package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.ShareSaveCommand;
import com.bluewhale.bi.application.command.ShareUpdateCommand;
import com.bluewhale.bi.application.service.BiShareService;
import com.bluewhale.bi.application.support.TicketPayload;
import com.bluewhale.bi.application.view.ShareLinkView;
import com.bluewhale.bi.application.view.ShareTicketView;
import com.bluewhale.bi.application.view.ShareView;
import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiDashboard;
import com.bluewhale.bi.domain.model.BiShare;
import com.bluewhale.bi.domain.repository.BiDashboardRepository;
import com.bluewhale.bi.domain.repository.BiShareRepository;
import com.bluewhale.bi.domain.security.BiHmacSigner;
import com.bluewhale.bi.domain.security.BiTicketStore;
import com.bluewhale.common.context.RequestContextHolder;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * 分享 / 嵌入配置用例实现。
 *
 * <p><b>匿名嵌入默认关闭</b>：开启必须三项齐全（anonymous + 域名白名单 + 过期时间），
 * 缺一在保存时就拒绝，避免「上线后才发现少配一项」。</p>
 *
 * <p><b>票据</b>：登录态换票后写入 Redis（TTL 300s），载荷绑定大屏、租户、用户与
 * audience；渲染端只接受 audience 匹配的票据，票据本身不携带任何管理权限。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiShareServiceImpl implements BiShareService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    /** 状态：启用 */
    private static final int STATUS_ENABLED = 1;

    /** 状态：撤销 */
    private static final int STATUS_REVOKED = 0;

    /** 受众前缀 */
    private static final String AUDIENCE_PREFIX = "dashboard:";

    /** M0 可用数据范围 */
    private static final String DEFAULT_SCOPE = "TENANT";

    /** 域名白名单最多条目 */
    private static final int MAX_DOMAINS = 20;

    /** 域名（支持 *.example.com 通配前缀） */
    private static final Pattern DOMAIN = Pattern.compile(
            "^(\\*\\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$");

    private final BiShareRepository shareRepository;

    private final BiDashboardRepository dashboardRepository;

    private final BiTicketStore ticketStore;

    private final BiProperties properties;

    /** 票据载荷序列化器（服务内自持） */
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public PageResult<ShareView> page(int current, int size, String keyword, Integer status) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<BiShare> shares = shareRepository.page(keyword, status, pageNo, pageSize);
        Map<Long, BiDashboard> dashboards = loadDashboards(shares);
        List<ShareView> records = shares.stream()
                .map(share -> toView(share, dashboards.get(share.getDashboardId())))
                .toList();
        return PageResult.of(records, shareRepository.count(keyword, status), pageNo, pageSize);
    }

    @Override
    public ShareView detail(Long id) {
        TenantContext.requireId();
        BiShare share = requireShare(id);
        return toView(share, dashboardRepository.findById(share.getDashboardId()).orElse(null));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ShareView create(ShareSaveCommand command) {
        TenantContext.requireId();
        BiDashboard dashboard = dashboardRepository.findById(command.getDashboardId())
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DASHBOARD_NOT_FOUND));
        String shareCode = StringUtils.hasText(command.getShareCode())
                ? command.getShareCode().trim().toLowerCase(Locale.ROOT) : generateShareCode();
        if (shareRepository.findByCode(shareCode).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_CODE_CONFLICT);
        }
        BiShare share = new BiShare();
        share.setDashboardId(dashboard.getId());
        share.setShareCode(shareCode);
        share.setScopeJson(textOrNull(command.getScopeJson()));
        share.setAnonymous(Boolean.TRUE.equals(command.getAnonymous()) ? 1 : 0);
        share.setDomainWhitelist(normalizeDomains(command.getDomainWhitelist()));
        share.setExpireAt(command.getExpireAt());
        share.setStatus(STATUS_ENABLED);
        share.setDescription(textOrNull(command.getDescription()));
        requireAnonymousReady(share);
        try {
            shareRepository.insert(share);
        } catch (DuplicateKeyException exception) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_CODE_CONFLICT);
        }
        return toView(share, dashboard);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ShareView update(Long id, ShareUpdateCommand command) {
        TenantContext.requireId();
        BiShare share = requireShare(id);
        if (share.getVersion() != command.getVersion()) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_VERSION_CONFLICT);
        }
        share.setScopeJson(textOrNull(command.getScopeJson()));
        share.setAnonymous(Boolean.TRUE.equals(command.getAnonymous()) ? 1 : 0);
        share.setDomainWhitelist(normalizeDomains(command.getDomainWhitelist()));
        share.setExpireAt(command.getExpireAt());
        share.setDescription(textOrNull(command.getDescription()));
        requireAnonymousReady(share);
        if (!shareRepository.update(share)) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_VERSION_CONFLICT);
        }
        return toView(share, dashboardRepository.findById(share.getDashboardId()).orElse(null));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void revoke(Long id) {
        TenantContext.requireId();
        BiShare share = requireShare(id);
        share.setStatus(STATUS_REVOKED);
        if (!shareRepository.update(share)) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_VERSION_CONFLICT);
        }
    }

    @Override
    public ShareTicketView issueTicket(String shareCode) {
        long tenantId = TenantContext.requireId();
        BiShare share = requireUsableShare(shareCode);
        BiDashboard dashboard = dashboardRepository.findById(share.getDashboardId())
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DASHBOARD_NOT_FOUND));
        String ticket = UUID.randomUUID().toString();
        TicketPayload payload = new TicketPayload();
        payload.setDashboardId(dashboard.getId());
        payload.setDashboardCode(dashboard.getCode());
        payload.setTenantId(tenantId);
        payload.setUserId(RequestContextHolder.getUserId());
        payload.setScopeType(DEFAULT_SCOPE);
        payload.setAudience(AUDIENCE_PREFIX + dashboard.getId());
        payload.setAnonymous(false);
        payload.setShareCode(share.getShareCode());
        payload.setIssuedAt(System.currentTimeMillis());
        long ttl = properties.getEmbed().getTicketTtlSeconds();
        ticketStore.putTicket(ticket, writePayload(payload), ttl);
        ShareTicketView view = new ShareTicketView();
        view.setTicket(ticket);
        view.setEmbedUrl(embedBase() + "/" + share.getShareCode() + "?ticket=" + ticket);
        view.setExpiresIn(ttl);
        view.setAudience(payload.getAudience());
        return view;
    }

    @Override
    public ShareLinkView anonymousLink(String shareCode) {
        TenantContext.requireId();
        BiShare share = requireUsableShare(shareCode);
        if (share.getAnonymous() != 1) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_ANONYMOUS_DISABLED);
        }
        requireAnonymousReady(share);
        long skew = properties.getEmbed().getAnonymousSkewSeconds();
        String ts = String.valueOf(System.currentTimeMillis() / 1000L);
        String nonce = UUID.randomUUID().toString().replace("-", "");
        String sign = BiHmacSigner.shareSignature(properties.getSecurity().getSecretKey(),
                share.getShareCode(), ts, nonce);
        ShareLinkView view = new ShareLinkView();
        view.setEmbedUrl(embedBase() + "/" + share.getShareCode()
                + "?ts=" + ts + "&nonce=" + nonce + "&sign=" + sign);
        view.setExpireAt(share.getExpireAt());
        view.setValidSeconds(skew);
        return view;
    }

    /**
     * 校验匿名三项是否齐全。
     *
     * @param share 分享配置
     * @throws com.bluewhale.common.core.exception.BizException 配置非法
     */
    private void requireAnonymousReady(BiShare share) {
        if (share.getExpireAt() != null && !share.getExpireAt().isAfter(LocalDateTime.now())) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_CONFIG_INVALID, "过期时间必须晚于当前时间");
        }
        if (share.getAnonymous() == 1) {
            if (!StringUtils.hasText(share.getDomainWhitelist())) {
                throw BiErrorCode.exception(BiErrorCode.SHARE_CONFIG_INVALID,
                        "开启匿名嵌入必须配置域名白名单");
            }
            if (share.getExpireAt() == null) {
                throw BiErrorCode.exception(BiErrorCode.SHARE_CONFIG_INVALID,
                        "开启匿名嵌入必须配置过期时间");
            }
        }
    }

    /**
     * 归一化域名白名单：去协议/端口/路径，转小写并去重。
     *
     * @param raw 原始白名单（逗号/分号/空格分隔）
     * @return 归一化白名单；空输入返回 {@code null}
     * @throws com.bluewhale.common.core.exception.BizException 域名非法或条目过多
     */
    private String normalizeDomains(String raw) {
        if (!StringUtils.hasText(raw)) {
            return null;
        }
        Set<String> domains = new LinkedHashSet<>();
        for (String item : raw.split("[,;\\s]+")) {
            String domain = normalizeDomain(item);
            if (domain != null) {
                domains.add(domain);
            }
        }
        if (domains.isEmpty()) {
            return null;
        }
        if (domains.size() > MAX_DOMAINS) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_CONFIG_INVALID, "域名白名单最多 " + MAX_DOMAINS + " 条");
        }
        return String.join(",", domains);
    }

    /**
     * 归一化单个域名。
     *
     * @param item 原始条目
     * @return 域名；空条目返回 {@code null}
     * @throws com.bluewhale.common.core.exception.BizException 域名非法
     */
    private String normalizeDomain(String item) {
        String domain = item == null ? "" : item.trim().toLowerCase(Locale.ROOT);
        if (domain.isEmpty()) {
            return null;
        }
        int scheme = domain.indexOf("://");
        if (scheme >= 0) {
            domain = domain.substring(scheme + 3);
        }
        int path = domain.indexOf('/');
        if (path >= 0) {
            domain = domain.substring(0, path);
        }
        int port = domain.lastIndexOf(':');
        if (port > 0) {
            domain = domain.substring(0, port);
        }
        if (!DOMAIN.matcher(domain).matches()) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_CONFIG_INVALID, "域名非法：" + item);
        }
        return domain;
    }

    /**
     * 生成分享编码（随机，避免跨租户撞码）。
     *
     * @return 分享编码
     */
    private String generateShareCode() {
        return "s" + UUID.randomUUID().toString().replace("-", "").substring(0, 24);
    }

    /**
     * 批量加载大屏（避免列表页 N+1）。
     *
     * @param shares 分享配置
     * @return 大屏索引
     */
    private Map<Long, BiDashboard> loadDashboards(List<BiShare> shares) {
        Map<Long, BiDashboard> dashboards = new HashMap<>();
        for (BiShare share : shares) {
            dashboards.computeIfAbsent(share.getDashboardId(),
                    key -> dashboardRepository.findById(key).orElse(null));
        }
        return dashboards;
    }

    /**
     * 装配分享视图。
     *
     * @param share 分享配置
     * @param dashboard 大屏（可空）
     * @return 分享视图
     */
    private ShareView toView(BiShare share, BiDashboard dashboard) {
        ShareView view = new ShareView();
        view.setId(share.getId());
        view.setDashboardId(share.getDashboardId());
        view.setDashboardCode(dashboard == null ? null : dashboard.getCode());
        view.setDashboardName(dashboard == null ? null : dashboard.getName());
        view.setShareCode(share.getShareCode());
        view.setScopeJson(share.getScopeJson());
        view.setAnonymous(share.getAnonymous() == 1);
        view.setDomainWhitelist(share.getDomainWhitelist());
        view.setExpireAt(share.getExpireAt());
        view.setAnonymousReady(share.getAnonymous() == 1
                && StringUtils.hasText(share.getDomainWhitelist())
                && share.getExpireAt() != null
                && share.getExpireAt().isAfter(LocalDateTime.now()));
        view.setStatus(share.getStatus());
        view.setDescription(share.getDescription());
        view.setVersion(share.getVersion());
        view.setCreateTime(share.getCreateTime());
        view.setUpdateTime(share.getUpdateTime());
        return view;
    }

    /**
     * 按主键加载分享配置。
     *
     * @param id 主键
     * @return 分享配置
     */
    private BiShare requireShare(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_NOT_FOUND);
        }
        return shareRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.SHARE_NOT_FOUND));
    }

    /**
     * 按编码加载可用分享（启用且未过期）。
     *
     * @param shareCode 分享编码
     * @return 分享配置
     */
    private BiShare requireUsableShare(String shareCode) {
        BiShare share = shareRepository.findByCode(shareCode)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.SHARE_NOT_FOUND));
        if (share.getStatus() != STATUS_ENABLED) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_REVOKED);
        }
        if (share.getExpireAt() != null && share.getExpireAt().isBefore(LocalDateTime.now())) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_EXPIRED);
        }
        return share;
    }

    /**
     * 序列化票据载荷。
     *
     * @param payload 票据载荷
     * @return JSON
     */
    private String writePayload(TicketPayload payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(BiErrorCode.SHARE_CONFIG_INVALID, exception.getOriginalMessage());
        }
    }

    /**
     * 嵌入地址前缀（去末尾斜杠）。
     *
     * @return 前缀
     */
    private String embedBase() {
        return StringUtils.trimTrailingCharacter(properties.getEmbed().getBaseUrl(), '/');
    }

    /**
     * 文本归一化（空白返回 {@code null}）。
     *
     * @param value 原始文本
     * @return 去空白文本或 {@code null}
     */
    private String textOrNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
