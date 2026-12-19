package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.EmbedAccessCommand;
import com.bluewhale.bi.application.command.OpenQueryCommand;
import com.bluewhale.bi.application.service.BiDashboardService;
import com.bluewhale.bi.application.service.BiOpenService;
import com.bluewhale.bi.application.service.BiPreAggregateService;
import com.bluewhale.bi.application.service.BiQueryAuditService;
import com.bluewhale.bi.application.support.BiQueryRouter;
import com.bluewhale.bi.application.support.BiViewAssembler;
import com.bluewhale.bi.application.support.QueryAuditEntry;
import com.bluewhale.bi.application.support.QueryTrace;
import com.bluewhale.bi.application.support.TicketPayload;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.DashboardComponentDataView;
import com.bluewhale.bi.application.view.DashboardDataView;
import com.bluewhale.bi.application.view.OpenDashboardSpecView;
import com.bluewhale.bi.application.view.PublishedDashboardView;
import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiChart;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiOpenApp;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.model.BiShare;
import com.bluewhale.bi.domain.preagg.BiAggregateSource;
import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartSlot;
import com.bluewhale.bi.domain.model.QueryChannel;
import com.bluewhale.bi.domain.query.BiChartQueryCompiler;
import com.bluewhale.bi.domain.query.CompiledQuery;
import com.bluewhale.bi.domain.repository.BiDashboardRepository;
import com.bluewhale.bi.domain.repository.BiDatasetFieldRepository;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.domain.repository.BiOpenAppRepository;
import com.bluewhale.bi.domain.repository.BiShareRepository;
import com.bluewhale.bi.domain.scope.BiScopeRules;
import com.bluewhale.bi.domain.security.BiFrameAncestors;
import com.bluewhale.bi.domain.security.BiHmacSigner;
import com.bluewhale.bi.domain.security.BiSecretCipher;
import com.bluewhale.bi.domain.security.BiTicketStore;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.function.Supplier;

/**
 * 嵌入与开放 API 用例实现。
 *
 * <p><b>开放 API 六道闸门</b>：AppKey → 时间窗 → HMAC 常量时间比较 → nonce 去重 →
 * 限流 → 数据集白名单 / 范围授权。任何一步失败都拒绝，不做「降级放行」。</p>
 *
 * <p><b>嵌入两条通道</b>：票据（登录态换取，Redis 300s，可刷新复用）与匿名签名
 * （ts + nonce + sign，域名白名单 + 过期时间三项齐全才可用）。二者都只渲染已发布
 * 快照，绝不读草稿。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BiOpenServiceImpl implements BiOpenService {

    /** 状态：启用 */
    private static final int STATUS_ENABLED = 1;

    /** 受众前缀 */
    private static final String AUDIENCE_PREFIX = "dashboard:";

    /** 数据范围：仅本租户 */
    private static final String SCOPE_TENANT = "TENANT";

    /** 数据范围：全部 */
    private static final String SCOPE_ALL = "ALL";

    /** 时间戳毫秒判定长度 */
    private static final int MILLIS_LENGTH = 13;

    /** 限流窗口（秒） */
    private static final long RATE_WINDOW_SECONDS = 60L;

    /** 开放 API 取数使用的图表类型（表格：槽位不限，但字段仍走白名单） */
    private static final String OPEN_CHART_TYPE = "table";

    private final BiOpenAppRepository openAppRepository;

    private final BiShareRepository shareRepository;

    private final BiDashboardRepository dashboardRepository;

    private final BiDatasetRepository datasetRepository;

    private final BiDatasetFieldRepository fieldRepository;

    private final BiDatasourceRepository datasourceRepository;

    private final BiDashboardService dashboardService;

    private final BiSecretCipher secretCipher;

    private final BiTicketStore ticketStore;

    private final BiQueryRouter queryRouter;

    private final BiPreAggregateService preAggregateService;

    private final BiProperties properties;

    private final BiQueryAuditService queryAuditService;

    /** JSON 解析器（服务内自持） */
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public ChartDataView querySigned(String appKey, String timestamp, String nonce, String body, String sign) {
        try {
            BiOpenApp app = authenticate(appKey, timestamp, nonce, body, sign);
            return queryRaw(app, body);
        } catch (BizException exception) {
            recordOpenBlocked(appKey, exception.getMessage());
            throw exception;
        }
    }

    @Override
    public OpenDashboardSpecView dashboardSpecSigned(String appKey, String timestamp, String nonce, String sign,
                                                     String code, Integer versionNo) {
        try {
            BiOpenApp app = authenticate(appKey, timestamp, nonce, "", sign);
            return dashboardSpec(app, code, versionNo);
        } catch (BizException exception) {
            recordOpenBlocked(appKey, exception.getMessage());
            throw exception;
        }
    }

    /**
     * 校验 AppKey + HMAC 签名、时间窗、nonce 与限流。
     *
     * @param appKey 应用键
     * @param timestamp 时间戳
     * @param nonce 随机串
     * @param body 原始请求体（GET 传空串）
     * @param sign 签名
     * @return 通过校验的应用（已绑定租户）
     */
    private BiOpenApp authenticate(String appKey, String timestamp, String nonce, String body, String sign) {
        if (!StringUtils.hasText(appKey) || !StringUtils.hasText(timestamp)
                || !StringUtils.hasText(nonce) || !StringUtils.hasText(sign)) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_API_SIGNATURE_MISSING);
        }
        BiOpenApp app = openAppRepository.findByAppKey(appKey.trim())
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.OPEN_API_SIGNATURE_INVALID));
        if (app.getStatus() != STATUS_ENABLED) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_DISABLED);
        }
        long skewSeconds = properties.getOpenApi().getTimestampSkewSeconds();
        requireTimestampWindow(timestamp, skewSeconds, BiErrorCode.OPEN_API_TIMESTAMP_INVALID);
        String secret = secretCipher.decrypt(app.getSecretCipher());
        String expected = BiHmacSigner.openApiSignature(secret, appKey.trim(), timestamp.trim(),
                nonce.trim(), body == null ? "" : body);
        if (!BiHmacSigner.constantTimeEquals(expected, sign.trim())) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_API_SIGNATURE_INVALID);
        }
        if (!ticketStore.reserveNonce("open:" + app.getAppKey(), nonce.trim(), skewSeconds * 2)) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_API_NONCE_REPLAYED);
        }
        long hits = ticketStore.increaseRate(app.getAppKey(), RATE_WINDOW_SECONDS);
        if (hits > Math.max(1, app.getRateLimit())) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_API_RATE_LIMITED);
        }
        return app;
    }

    /**
     * 解析原始请求体并取数（签名基于原始 body，必须由同一份文本解析）。
     *
     * @param app 已认证应用
     * @param rawBody 原始 JSON
     * @return 图表数据
     */
    private ChartDataView queryRaw(BiOpenApp app, String rawBody) {
        if (!StringUtils.hasText(rawBody)) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_API_SIGNATURE_INVALID, "请求体不能为空");
        }
        try {
            OpenQueryCommand command = objectMapper.readValue(rawBody, OpenQueryCommand.class);
            if (command == null || command.getDatasetId() == null) {
                throw BiErrorCode.exception(BiErrorCode.OPEN_API_SIGNATURE_INVALID, "缺少 datasetId");
            }
            return query(app, command);
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_API_SIGNATURE_INVALID, "请求体不是合法 JSON");
        }
    }

    /**
     * 开放 API 取数（只接受数据集 + 槽位，不接受裸 SQL）。
     *
     * @param app 已认证应用
     * @param command 取数命令
     * @return 图表数据
     */
    private ChartDataView query(BiOpenApp app, OpenQueryCommand command) {
        long tenantId = requireTenant(app);
        return withTenant(tenantId, () -> {
            BiDataset dataset = datasetRepository.findById(command.getDatasetId())
                    .filter(item -> item.getStatus() == STATUS_ENABLED)
                    .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND));
            requireDatasetAllowed(app, dataset);
            requireRowScopeSupported(dataset);
            List<BiDatasetField> fields = fieldRepository.listByDatasetId(dataset.getId());
            BiDatasource datasource = datasourceRepository.findById(dataset.getDatasourceId())
                    .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND));
            ChartSlot slot = new ChartSlot();
            slot.setDimensions(command.getDimensions() == null ? List.of() : command.getDimensions());
            slot.setMeasures(command.getMeasures() == null ? List.of() : command.getMeasures());
            slot.setSortField(command.getSortField());
            slot.setSortOrder(command.getSortOrder());
            slot.setTopN(command.getTopN());
            List<ChartFilter> filters = command.getFilters() == null ? List.of() : command.getFilters();
            BiChart chart = new BiChart();
            chart.setChartType(OPEN_CHART_TYPE);
            chart.setDatasetId(dataset.getId());
            chart.setTopN(command.getTopN());
            BiAggregateSource aggSource = preAggregateService
                    .match(dataset, slot, filters).orElse(null);
            CompiledQuery compiled = BiChartQueryCompiler.compile(dataset, datasource.getDialect(), tenantId,
                    fields, chart, slot, filters, properties.getQuery().getMaxRows(), aggSource);
            BiQueryResult result = queryRouter.query(dataset, datasource, compiled.getSql(),
                    compiled.getParams(), compiled.getLimit(), aggSource != null);
            result.setColumns(compiled.getColumns());
            ChartDataView view = BiViewAssembler.toChartDataView(result);
            recordOpenQuery(tenantId, dataset, compiled, view);
            log.info("BI 开放 API 取数: appKey={}, datasetId={}, rows={}, costMs={}",
                    app.getAppKey(), dataset.getId(), view.getRows().size(), view.getCostMs());
            return view;
        });
    }

    /**
     * 已发布大屏 spec（脱敏 SQL）。
     *
     * @param app 已认证应用
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @return spec
     */
    private OpenDashboardSpecView dashboardSpec(BiOpenApp app, String code, Integer versionNo) {
        long tenantId = requireTenant(app);
        return withTenant(tenantId, () -> {
            PublishedDashboardView head = dashboardService.published(code, versionNo);
            JsonNode snapshot = dashboardService.publishedSnapshotForTenant(code, versionNo, tenantId);
            OpenDashboardSpecView view = new OpenDashboardSpecView();
            view.setCode(head.getCode());
            view.setName(head.getName());
            view.setLayoutMode(head.getLayoutMode());
            view.setDesignWidth(head.getDesignWidth());
            view.setDesignHeight(head.getDesignHeight());
            view.setVersionNo(head.getVersionNo());
            view.setPublishedAt(head.getPublishedAt());
            view.setLayout(snapshot.path("layout"));
            view.setCharts(snapshot.path("charts"));
            view.setDatasets(sanitizeDatasets(snapshot.path("datasets")));
            return view;
        });
    }

    @Override
    public String embedFrameAncestors(String shareCode) {
        if (!StringUtils.hasText(shareCode)) {
            return BiFrameAncestors.NONE;
        }
        BiShare share = shareRepository.findByCode(shareCode.trim()).orElse(null);
        if (share == null || share.getStatus() != STATUS_ENABLED) {
            return BiFrameAncestors.NONE;
        }
        if (share.getExpireAt() != null && share.getExpireAt().isBefore(LocalDateTime.now())) {
            return BiFrameAncestors.NONE;
        }
        if (share.getAnonymous() == 1 && !StringUtils.hasText(share.getDomainWhitelist())) {
            return BiFrameAncestors.NONE;
        }
        return BiFrameAncestors.policyOf(share.getDomainWhitelist());
    }

    @Override
    public DashboardDataView embedData(String shareCode, EmbedAccessCommand command, String clientIp,
                                       String userAgent, String headerOrigin) {
        BiShare share = shareRepository.findByCode(shareCode)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.SHARE_NOT_FOUND));
        try {
            if (share.getStatus() != STATUS_ENABLED) {
                throw BiErrorCode.exception(BiErrorCode.SHARE_REVOKED);
            }
            if (share.getExpireAt() != null && share.getExpireAt().isBefore(LocalDateTime.now())) {
                throw BiErrorCode.exception(BiErrorCode.SHARE_EXPIRED);
            }
            if (StringUtils.hasText(command.getTicket())) {
                return renderByTicket(share, command, clientIp, userAgent);
            }
            return renderAnonymous(share, command, clientIp, userAgent, headerOrigin);
        } catch (BizException exception) {
            recordEmbedBlocked(share, command, clientIp, userAgent, exception.getMessage());
            throw exception;
        }
    }

    /**
     * 票据通道渲染。
     *
     * @param share 分享配置
     * @param command 访问凭证
     * @param clientIp 调用方 IP
     * @param userAgent 用户代理
     * @return 组件数据
     */
    private DashboardDataView renderByTicket(BiShare share, EmbedAccessCommand command,
                                             String clientIp, String userAgent) {
        String ticket = command.getTicket().trim();
        String payloadJson = ticketStore.getTicket(ticket)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.TICKET_INVALID));
        TicketPayload payload = readPayload(payloadJson);
        if (payload.getDashboardId() == null || !payload.getDashboardId().equals(share.getDashboardId())
                || !(AUDIENCE_PREFIX + share.getDashboardId()).equals(payload.getAudience())) {
            throw BiErrorCode.exception(BiErrorCode.TICKET_INVALID, "票据与分享大屏不匹配");
        }
        DashboardDataView view = dashboardService.publishedDataForTenant(payload.getDashboardCode(), null,
                payload.getTenantId(), QueryTrace.embed(share.getShareCode(), false, payload.getUserId(),
                        clientIp, userAgent));
        log.info("BI 嵌入访问: shareCode={}, channel=TICKET, anonymous={}, tenantId={}, userId={}, ip={}, "
                        + "ua={}, components={}, rows={}",
                share.getShareCode(), payload.isAnonymous(), payload.getTenantId(), payload.getUserId(),
                clientIp, userAgent, view.getComponents().size(), countRows(view));
        return view;
    }

    /**
     * 匿名签名通道渲染。
     *
     * @param share 分享配置
     * @param command 访问凭证
     * @param clientIp 调用方 IP
     * @param userAgent 用户代理
     * @param headerOrigin 请求头来源
     * @return 组件数据
     */
    private DashboardDataView renderAnonymous(BiShare share, EmbedAccessCommand command,
                                              String clientIp, String userAgent, String headerOrigin) {
        if (share.getAnonymous() != 1) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_ANONYMOUS_DISABLED);
        }
        if (!StringUtils.hasText(share.getDomainWhitelist()) || share.getExpireAt() == null) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_CONFIG_INVALID,
                    "匿名嵌入缺少域名白名单或过期时间");
        }
        if (!StringUtils.hasText(command.getTs()) || !StringUtils.hasText(command.getNonce())
                || !StringUtils.hasText(command.getSign())) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_SIGNATURE_INVALID, "缺少 ts/nonce/sign");
        }
        long skewSeconds = properties.getEmbed().getAnonymousSkewSeconds();
        requireTimestampWindow(command.getTs(), skewSeconds, BiErrorCode.SHARE_SIGNATURE_EXPIRED);
        requireOriginAllowed(share.getDomainWhitelist(), StringUtils.hasText(command.getOrigin())
                ? command.getOrigin() : headerOrigin);
        String expected = BiHmacSigner.shareSignature(properties.getSecurity().getSecretKey(),
                share.getShareCode(), command.getTs().trim(), command.getNonce().trim());
        if (!BiHmacSigner.constantTimeEquals(expected, command.getSign().trim())) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_SIGNATURE_INVALID);
        }
        if (!ticketStore.reserveNonce("share:" + share.getShareCode(), command.getNonce().trim(),
                skewSeconds * 2)) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_NONCE_REPLAYED);
        }
        String dashboardCode = dashboardRepository.findById(share.getDashboardId())
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DASHBOARD_NOT_FOUND)).getCode();
        DashboardDataView view = dashboardService.publishedDataForTenant(dashboardCode, null,
                share.getTenantId(), QueryTrace.embed(share.getShareCode(), true, null, clientIp, userAgent));
        log.info("BI 嵌入访问: shareCode={}, channel=ANONYMOUS, ip={}, ua={}, components={}, rows={}",
                share.getShareCode(), clientIp, userAgent, view.getComponents().size(), countRows(view));
        return view;
    }

    /**
     * 记录开放 API 成功取数审计。
     *
     * @param tenantId 应用绑定租户
     * @param dataset 数据集
     * @param compiled 编译结果（SQL 与参数仅用于摘要）
     * @param view 取数结果
     */
    private void recordOpenQuery(long tenantId, BiDataset dataset, CompiledQuery compiled, ChartDataView view) {
        QueryAuditEntry entry = QueryAuditEntry.of(QueryChannel.OPENAPI);
        entry.setTenantId(tenantId);
        entry.setDatasetId(dataset.getId());
        entry.setSql(compiled.getSql());
        entry.setParams(compiled.getParams());
        entry.setScopeType(dataset.getScopeType());
        entry.setRowCount(view.getTotal());
        entry.setCostMs(view.getCostMs());
        queryAuditService.record(entry);
    }

    /**
     * 记录开放 API 被拦截审计（租户未知时只记应用日志）。
     *
     * @param appKey 应用键
     * @param reason 拦截原因
     */
    private void recordOpenBlocked(String appKey, String reason) {
        if (!StringUtils.hasText(appKey)) {
            return;
        }
        BiOpenApp app = openAppRepository.findByAppKey(appKey.trim()).orElse(null);
        if (app == null || app.getTenantId() == null) {
            return;
        }
        QueryAuditEntry entry = QueryAuditEntry.of(QueryChannel.OPENAPI);
        entry.setTenantId(app.getTenantId());
        queryAuditService.recordBlocked(entry, reason);
    }

    /**
     * 记录嵌入被拦截审计。
     *
     * @param share 分享配置
     * @param command 访问凭证
     * @param clientIp 调用方 IP
     * @param userAgent 用户代理
     * @param reason 拦截原因
     */
    private void recordEmbedBlocked(BiShare share, EmbedAccessCommand command, String clientIp,
                                    String userAgent, String reason) {
        QueryAuditEntry entry = QueryAuditEntry.of(QueryChannel.EMBED);
        entry.setTenantId(share.getTenantId());
        entry.setShareCode(share.getShareCode());
        entry.setAnonymous(!StringUtils.hasText(command.getTicket()));
        entry.setClientIp(clientIp);
        entry.setUserAgent(userAgent);
        queryAuditService.recordBlocked(entry, reason);
    }

    /**
     * 开放 API 无登录身份，行级范围数据集一律拒绝（失败关闭，不退化成「不过滤」）。
     *
     * @param dataset 数据集
     * @throws BizException 行级范围数据集
     */
    private void requireRowScopeSupported(BiDataset dataset) {
        if (BiScopeRules.isRowScoped(dataset.getScopeType())) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_API_SCOPE_FORBIDDEN,
                    "数据集 " + dataset.getCode() + " 声明行级范围，开放 API 无登录身份");
        }
    }

    /**
     * 校验数据集白名单与最大数据范围。
     *
     * @param app 应用
     * @param dataset 数据集
     */
    private void requireDatasetAllowed(BiOpenApp app, BiDataset dataset) {
        if (StringUtils.hasText(app.getDatasetWhitelist())) {
            boolean allowed = List.of(app.getDatasetWhitelist().split(","))
                    .contains(String.valueOf(dataset.getId()));
            if (!allowed) {
                throw BiErrorCode.exception(BiErrorCode.OPEN_API_DATASET_FORBIDDEN);
            }
        }
        if (SCOPE_TENANT.equalsIgnoreCase(app.getMaxScope())
                && SCOPE_ALL.equalsIgnoreCase(dataset.getScopeType())) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_API_SCOPE_FORBIDDEN);
        }
    }

    /**
     * 校验来源域名是否命中白名单（支持 *.example.com）。
     *
     * @param whitelist 白名单
     * @param origin 来源（URL 或域名）
     * @throws BizException 未命中
     */
    private void requireOriginAllowed(String whitelist, String origin) {
        String host = normalizeHost(origin);
        if (host == null) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_DOMAIN_FORBIDDEN, "缺少来源信息");
        }
        for (String entry : whitelist.split(",")) {
            String domain = entry.trim().toLowerCase(Locale.ROOT);
            if (domain.isEmpty()) {
                continue;
            }
            if (domain.equals(host)) {
                return;
            }
            if (domain.startsWith("*.") && host.endsWith(domain.substring(1))) {
                return;
            }
        }
        throw BiErrorCode.exception(BiErrorCode.SHARE_DOMAIN_FORBIDDEN, host);
    }

    /**
     * 从 URL/域名中提取主机（小写，去协议/路径/端口）。
     *
     * @param origin 来源
     * @return 主机；无法解析返回 {@code null}
     */
    private String normalizeHost(String origin) {
        if (!StringUtils.hasText(origin)) {
            return null;
        }
        String value = origin.trim().toLowerCase(Locale.ROOT);
        if ("null".equals(value)) {
            return null;
        }
        int scheme = value.indexOf("://");
        if (scheme >= 0) {
            value = value.substring(scheme + 3);
        }
        int path = value.indexOf('/');
        if (path >= 0) {
            value = value.substring(0, path);
        }
        int port = value.lastIndexOf(':');
        if (port > 0) {
            value = value.substring(0, port);
        }
        return value.isEmpty() ? null : value;
    }

    /**
     * 校验时间戳窗口（兼容秒与毫秒）。
     *
     * @param raw 时间戳
     * @param skewSeconds 允许偏差（秒）
     * @param errorCode 越界错误码
     */
    private void requireTimestampWindow(String raw, long skewSeconds, int errorCode) {
        long timestamp;
        try {
            String value = raw.trim();
            timestamp = value.length() >= MILLIS_LENGTH ? Long.parseLong(value) : Long.parseLong(value) * 1000L;
        } catch (NumberFormatException exception) {
            throw BiErrorCode.exception(errorCode, "时间戳不是数字");
        }
        if (Math.abs(System.currentTimeMillis() - timestamp) > Math.max(1L, skewSeconds) * 1000L) {
            throw BiErrorCode.exception(errorCode);
        }
    }

    /**
     * 解析票据载荷。
     *
     * @param payloadJson 载荷 JSON
     * @return 载荷
     */
    private TicketPayload readPayload(String payloadJson) {
        try {
            TicketPayload payload = objectMapper.readValue(payloadJson, TicketPayload.class);
            if (payload == null || payload.getDashboardId() == null || payload.getTenantId() == null) {
                throw BiErrorCode.exception(BiErrorCode.TICKET_INVALID);
            }
            return payload;
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(BiErrorCode.TICKET_INVALID);
        }
    }

    /**
     * 移除数据集 SQL，只保留字段元数据。
     *
     * @param datasets 快照数据集节点
     * @return 脱敏节点
     */
    private ObjectNode sanitizeDatasets(JsonNode datasets) {
        ObjectNode result = objectMapper.createObjectNode();
        if (datasets == null || !datasets.isObject()) {
            return result;
        }
        datasets.fields().forEachRemaining(entry -> {
            if (entry.getValue() instanceof ObjectNode node) {
                ObjectNode copy = node.deepCopy();
                copy.remove("sqlText");
                result.set(entry.getKey(), copy);
            }
        });
        return result;
    }

    /**
     * 统计组件返回行数。
     *
     * @param view 大屏数据
     * @return 行数合计
     */
    private int countRows(DashboardDataView view) {
        int rows = 0;
        for (DashboardComponentDataView component : view.getComponents()) {
            ChartDataView data = component.getData();
            if (data != null && data.getRows() != null) {
                rows += data.getRows().size();
            }
        }
        return rows;
    }

    /**
     * 取应用绑定租户（缺失视为配置错误，失败关闭）。
     *
     * @param app 应用
     * @return 租户
     */
    private long requireTenant(BiOpenApp app) {
        if (app.getTenantId() == null) {
            throw BiErrorCode.exception(BiErrorCode.OPEN_APP_CONFIG_INVALID, "应用未绑定租户");
        }
        return app.getTenantId();
    }

    /**
     * 以指定租户执行（嵌入/开放通道无登录态）。
     *
     * @param tenantId 租户
     * @param action 动作
     * @param <T> 返回类型
     * @return 动作结果
     */
    private <T> T withTenant(long tenantId, Supplier<T> action) {
        Long previous = TenantContext.get();
        TenantContext.set(tenantId);
        try {
            return action.get();
        } finally {
            TenantContext.set(previous);
        }
    }
}
