package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.DashboardCopyCommand;
import com.bluewhale.bi.application.command.DashboardLayoutCommand;
import com.bluewhale.bi.application.command.DashboardPublishCommand;
import com.bluewhale.bi.application.command.DashboardRollbackCommand;
import com.bluewhale.bi.application.command.DashboardSaveCommand;
import com.bluewhale.bi.application.command.DashboardUpdateCommand;
import com.bluewhale.bi.application.service.BiDashboardService;
import com.bluewhale.bi.application.service.BiPreAggregateService;
import com.bluewhale.bi.application.service.BiQueryAuditService;
import com.bluewhale.bi.application.support.BiQueryRouter;
import com.bluewhale.bi.application.support.BiScopeSupport;
import com.bluewhale.bi.application.support.BiViewAssembler;
import com.bluewhale.bi.application.support.DashboardComponent;
import com.bluewhale.bi.application.support.DashboardLayout;
import com.bluewhale.bi.application.support.DashboardLayoutSupport;
import com.bluewhale.bi.application.support.QueryAuditEntry;
import com.bluewhale.bi.application.support.QueryTrace;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.DashboardComponentDataView;
import com.bluewhale.bi.application.view.DashboardDataView;
import com.bluewhale.bi.application.view.DashboardVersionView;
import com.bluewhale.bi.application.view.DashboardView;
import com.bluewhale.bi.application.view.PublishedDashboardView;
import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.cache.BiRenderCache;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiChart;
import com.bluewhale.bi.domain.model.BiDashboard;
import com.bluewhale.bi.domain.model.BiDashboardVersion;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.model.BiTheme;
import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartSlot;
import com.bluewhale.bi.domain.model.DatasetFieldType;
import com.bluewhale.bi.domain.preagg.BiAggregateSource;
import com.bluewhale.bi.domain.query.BiChartQueryCompiler;
import com.bluewhale.bi.domain.query.CompiledQuery;
import com.bluewhale.bi.domain.repository.BiChartRepository;
import com.bluewhale.bi.domain.repository.BiDashboardRepository;
import com.bluewhale.bi.domain.repository.BiDashboardVersionRepository;
import com.bluewhale.bi.domain.repository.BiDatasetFieldRepository;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.domain.repository.BiFolderRepository;
import com.bluewhale.bi.domain.repository.BiThemeRepository;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.common.context.RequestContextHolder;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * BI 大屏用例实现。
 *
 * <p><b>草稿链路</b>：编辑器只提交布局 JSON，服务端归一化后落库，并用行版本号做 CAS；
 * 两个设计者同时保存时后写失败并收到可读提示。</p>
 *
 * <p><b>发布链路</b>：发布前校验组件引用的图表与数据集均可用，然后把「布局 + 图表 spec +
 * 数据集字段快照」内联进 {@code snapshot_json}。运行态只读版本表，因此后续编辑不会污染
 * 已发布口径；回滚 = 复制旧快照新建版本，历史版本只增不改。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiDashboardServiceImpl implements BiDashboardService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    /** 组件类型：图表 */
    private static final String COMPONENT_CHART = "chart";

    /** 状态：启用 / 已发布 */
    private static final int STATUS_ENABLED = 1;

    /** 状态：草稿 */
    private static final int STATUS_DRAFT = 0;

    private final BiDashboardRepository dashboardRepository;

    private final BiDashboardVersionRepository versionRepository;

    private final BiChartRepository chartRepository;

    private final BiDatasetRepository datasetRepository;

    private final BiDatasetFieldRepository fieldRepository;

    private final BiDatasourceRepository datasourceRepository;

    private final BiQueryRouter queryRouter;

    private final BiScopeSupport scopeSupport;

    private final BiProperties properties;

    private final BiThemeRepository themeRepository;

    private final BiFolderRepository folderRepository;

    private final BiQueryAuditService queryAuditService;

    private final BiRenderCache renderCache;

    private final BiPreAggregateService preAggregateService;

    /** 布局/快照 JSON 解析器（服务内自持，避免依赖外部 Jackson 配置） */
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public PageResult<DashboardView> page(int current, int size, String keyword, Integer status,
                                          Long folderId) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<DashboardView> records = dashboardRepository.page(keyword, status, folderId, pageNo, pageSize)
                .stream().map(BiViewAssembler::toDashboardView).toList();
        return PageResult.of(records, dashboardRepository.count(keyword, status, folderId), pageNo, pageSize);
    }

    @Override
    public DashboardView detail(Long id) {
        TenantContext.requireId();
        BiDashboard dashboard = requireDashboard(id);
        DashboardView view = BiViewAssembler.toDashboardView(dashboard);
        view.setThemeTokensJson(tokensOf(dashboard.getThemeId()));
        view.setPublishedVersionNo(versionRepository.findLatest(id)
                .map(BiDashboardVersion::getVersionNo).orElse(null));
        return view;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DashboardView create(DashboardSaveCommand command) {
        TenantContext.requireId();
        if (dashboardRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.DASHBOARD_CODE_CONFLICT);
        }
        BiDashboard dashboard = new BiDashboard();
        dashboard.setCode(command.getCode().trim());
        dashboard.setName(command.getName().trim());
        dashboard.setLayoutMode(command.getLayoutMode());
        dashboard.setDesignWidth(command.getDesignWidth());
        dashboard.setDesignHeight(command.getDesignHeight());
        dashboard.setLayoutJson(DashboardLayoutSupport.write(DashboardLayoutSupport.empty()));
        dashboard.setStatus(STATUS_DRAFT);
        dashboard.setDescription(textOrNull(command.getDescription()));
        dashboardRepository.insert(dashboard);
        return BiViewAssembler.toDashboardView(dashboard);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DashboardView update(Long id, DashboardUpdateCommand command) {
        TenantContext.requireId();
        BiDashboard dashboard = requireDashboard(id);
        requireThemeUsable(command.getThemeId());
        requireFolderExists(command.getFolderId());
        dashboard.setName(command.getName().trim());
        dashboard.setLayoutMode(command.getLayoutMode());
        dashboard.setDesignWidth(command.getDesignWidth());
        dashboard.setDesignHeight(command.getDesignHeight());
        dashboard.setDescription(textOrNull(command.getDescription()));
        dashboard.setThemeId(command.getThemeId());
        dashboard.setFolderId(command.getFolderId());
        dashboard.setVersion(command.getVersion());
        requireVersionUpdated(dashboard);
        return detail(id);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DashboardView saveLayout(Long id, DashboardLayoutCommand command) {
        TenantContext.requireId();
        BiDashboard dashboard = requireDashboard(id);
        DashboardLayout layout = DashboardLayoutSupport.normalize(command.getLayoutJson(),
                command.getLayoutMode(), command.getDesignWidth(), command.getDesignHeight());
        dashboard.setLayoutMode(command.getLayoutMode());
        dashboard.setDesignWidth(command.getDesignWidth());
        dashboard.setDesignHeight(command.getDesignHeight());
        dashboard.setLayoutJson(DashboardLayoutSupport.write(layout));
        dashboard.setVersion(command.getVersion());
        requireVersionUpdated(dashboard);
        return detail(id);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        TenantContext.requireId();
        requireDashboard(id);
        dashboardRepository.deleteById(id);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DashboardVersionView publish(Long id, DashboardPublishCommand command) {
        TenantContext.requireId();
        BiDashboard dashboard = requireDashboard(id);
        DashboardLayout layout = DashboardLayoutSupport.normalize(dashboard.getLayoutJson(),
                dashboard.getLayoutMode(), dashboard.getDesignWidth(), dashboard.getDesignHeight());
        if (layout.getComponents().isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.DASHBOARD_LAYOUT_INVALID, "大屏还没有组件，无法发布");
        }
        Map<Long, BiChart> charts = new LinkedHashMap<>();
        Map<Long, BiDataset> datasets = new LinkedHashMap<>();
        Map<Long, List<BiDatasetField>> fields = new HashMap<>();
        collectReferences(layout, charts, datasets, fields);
        String snapshotJson = buildSnapshot(dashboard, layout, charts, datasets, fields);
        BiDashboardVersion version = newSnapshot(dashboard, snapshotJson,
                command == null ? null : textOrNull(command.getRemark()));
        insertVersion(version);
        dashboard.setStatus(STATUS_ENABLED);
        requireVersionUpdated(dashboard);
        return BiViewAssembler.toDashboardVersionView(version);
    }

    @Override
    public List<DashboardVersionView> versions(Long id) {
        TenantContext.requireId();
        requireDashboard(id);
        return versionRepository.listByDashboardId(id).stream()
                .map(BiViewAssembler::toDashboardVersionView).toList();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DashboardVersionView rollback(Long id, DashboardRollbackCommand command) {
        TenantContext.requireId();
        BiDashboard dashboard = requireDashboard(id);
        BiDashboardVersion target = versionRepository
                .findByDashboardIdAndVersionNo(id, command.getVersionNo())
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DASHBOARD_VERSION_NOT_FOUND));
        JsonNode root = readTree(target.getSnapshotJson());
        Drilldown drilldown = drilldown(root, dashboard);
        BiDashboardVersion version = newSnapshot(dashboard, target.getSnapshotJson(),
                "回滚至 v" + command.getVersionNo());
        insertVersion(version);
        dashboard.setLayoutJson(drilldown.layoutJson);
        dashboard.setLayoutMode(drilldown.layoutMode);
        dashboard.setDesignWidth(drilldown.designWidth);
        dashboard.setDesignHeight(drilldown.designHeight);
        dashboard.setStatus(STATUS_ENABLED);
        requireVersionUpdated(dashboard);
        return BiViewAssembler.toDashboardVersionView(version);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public DashboardView copy(Long id, DashboardCopyCommand command) {
        TenantContext.requireId();
        BiDashboard source = requireDashboard(id);
        if (dashboardRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.DASHBOARD_CODE_CONFLICT);
        }
        BiDashboard copy = new BiDashboard();
        copy.setCode(command.getCode().trim());
        copy.setName(command.getName().trim());
        copy.setLayoutMode(source.getLayoutMode());
        copy.setDesignWidth(source.getDesignWidth());
        copy.setDesignHeight(source.getDesignHeight());
        copy.setLayoutJson(source.getLayoutJson());
        copy.setThemeId(source.getThemeId());
        copy.setFolderId(source.getFolderId());
        copy.setStatus(STATUS_DRAFT);
        copy.setDescription(source.getDescription());
        dashboardRepository.insert(copy);
        return BiViewAssembler.toDashboardView(copy);
    }

    @Override
    public PublishedDashboardView published(String code, Integer versionNo) {
        TenantContext.requireId();
        SnapshotContext context = loadSnapshot(code, versionNo);
        PublishedDashboardView view = new PublishedDashboardView();
        view.setCode(context.dashboard.getCode());
        view.setName(context.dashboard.getName());
        view.setLayoutMode(context.layoutMode);
        view.setDesignWidth(context.designWidth);
        view.setDesignHeight(context.designHeight);
        view.setLayoutJson(context.layoutJson);
        view.setThemeId(context.dashboard.getThemeId());
        view.setThemeTokensJson(context.themeTokensJson);
        view.setVersionNo(context.version.getVersionNo());
        view.setPublishedAt(context.version.getPublishedAt());
        return view;
    }

    @Override
    public DashboardDataView publishedData(String code, Integer versionNo) {
        return publishedDataInternal(code, versionNo, TenantContext.requireId(), adminTrace());
    }

    @Override
    public DashboardDataView publishedDataForTenant(String code, Integer versionNo, long tenantId) {
        return publishedDataForTenant(code, versionNo, tenantId, adminTrace());
    }

    /**
     * 平台内登录态链路：带上当前请求用户，行级范围按此人收窄。
     *
     * @return 追踪信息
     */
    private QueryTrace adminTrace() {
        QueryTrace trace = QueryTrace.admin();
        trace.setUserId(RequestContextHolder.getUserId());
        return trace;
    }

    @Override
    public DashboardDataView publishedDataForTenant(String code, Integer versionNo, long tenantId,
                                                    QueryTrace trace) {
        Long previous = TenantContext.get();
        TenantContext.set(tenantId);
        try {
            return publishedDataInternal(code, versionNo, tenantId,
                    trace == null ? adminTrace() : trace);
        } finally {
            TenantContext.set(previous);
        }
    }

    @Override
    public JsonNode publishedSnapshotForTenant(String code, Integer versionNo, long tenantId) {
        Long previous = TenantContext.get();
        TenantContext.set(tenantId);
        try {
            return loadSnapshot(code, versionNo).snapshot;
        } finally {
            TenantContext.set(previous);
        }
    }

    /**
     * 以显式租户渲染已发布快照。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @param tenantId 租户
     * @param trace 取数链路追踪（查询审计）
     * @return 组件数据
     */
    private DashboardDataView publishedDataInternal(String code, Integer versionNo, long tenantId,
                                                    QueryTrace trace) {
        SnapshotContext context = loadSnapshot(code, versionNo);
        DashboardDataView view = new DashboardDataView();
        view.setCode(context.dashboard.getCode());
        view.setName(context.dashboard.getName());
        view.setLayoutMode(context.layoutMode);
        view.setDesignWidth(context.designWidth);
        view.setDesignHeight(context.designHeight);
        view.setLayoutJson(context.layoutJson);
        view.setThemeId(context.dashboard.getThemeId());
        view.setThemeTokensJson(context.themeTokensJson);
        view.setVersionNo(context.version.getVersionNo());
        DashboardLayout layout = DashboardLayoutSupport.read(context.layoutJson);
        Map<Long, BiDatasource> datasources = new HashMap<>();
        for (DashboardComponent component : layout.getComponents()) {
            if (!COMPONENT_CHART.equals(component.getType())) {
                continue;
            }
            view.getComponents().add(renderComponent(context, component, tenantId, datasources, trace));
        }
        return view;
    }

    /**
     * 校验并收集组件引用的图表、数据集与字段。
     *
     * @param layout 布局
     * @param charts 图表（输出）
     * @param datasets 数据集（输出）
     * @param fields 字段（输出）
     * @throws BizException 引用失效
     */
    private void collectReferences(DashboardLayout layout, Map<Long, BiChart> charts,
                                   Map<Long, BiDataset> datasets, Map<Long, List<BiDatasetField>> fields) {
        for (DashboardComponent component : layout.getComponents()) {
            if (!COMPONENT_CHART.equals(component.getType())) {
                continue;
            }
            Long chartId = DashboardLayoutSupport.chartIdOf(component);
            BiChart chart = chartId == null ? null : chartRepository.findById(chartId).orElse(null);
            if (chart == null || chart.getStatus() != STATUS_ENABLED) {
                throw BiErrorCode.exception(BiErrorCode.DASHBOARD_CHART_MISSING,
                        "组件 " + component.getId() + " 引用的图表不可用");
            }
            BiDataset dataset = datasetRepository.findById(chart.getDatasetId())
                    .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DASHBOARD_CHART_MISSING,
                            "组件 " + component.getId() + " 引用的数据集不存在"));
            if (dataset.getStatus() != STATUS_ENABLED) {
                throw BiErrorCode.exception(BiErrorCode.DASHBOARD_CHART_MISSING,
                        "组件 " + component.getId() + " 引用的数据集已停用");
            }
            charts.put(chart.getId(), chart);
            datasets.put(dataset.getId(), dataset);
            fields.computeIfAbsent(dataset.getId(), key -> fieldRepository.listByDatasetId(key));
        }
    }

    /**
     * 构建发布快照（布局 + 图表 spec + 数据集字段快照）。
     *
     * @param dashboard 大屏
     * @param layout 归一化布局
     * @param charts 图表
     * @param datasets 数据集
     * @param fields 字段
     * @return 快照 JSON
     */
    private String buildSnapshot(BiDashboard dashboard, DashboardLayout layout, Map<Long, BiChart> charts,
                                 Map<Long, BiDataset> datasets, Map<Long, List<BiDatasetField>> fields) {
        ObjectNode root = objectMapper.createObjectNode();
        root.put("dashboardId", String.valueOf(dashboard.getId()));
        root.put("dashboardCode", dashboard.getCode());
        root.put("dashboardName", dashboard.getName());
        root.put("layoutMode", dashboard.getLayoutMode());
        root.put("designWidth", dashboard.getDesignWidth());
        root.put("designHeight", dashboard.getDesignHeight());
        root.put("themeId", dashboard.getThemeId() == null ? null : String.valueOf(dashboard.getThemeId()));
        root.put("themeTokens", tokensOf(dashboard.getThemeId()));
        root.set("layout", objectMapper.valueToTree(layout));
        ObjectNode chartsNode = root.putObject("charts");
        for (Map.Entry<Long, BiChart> entry : charts.entrySet()) {
            chartsNode.set(String.valueOf(entry.getKey()), chartNode(entry.getValue()));
        }
        ObjectNode datasetsNode = root.putObject("datasets");
        for (Map.Entry<Long, BiDataset> entry : datasets.entrySet()) {
            datasetsNode.set(String.valueOf(entry.getKey()),
                    datasetNode(entry.getValue(), fields.getOrDefault(entry.getKey(), List.of())));
        }
        try {
            return objectMapper.writeValueAsString(root);
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(BiErrorCode.DASHBOARD_LAYOUT_INVALID, exception.getOriginalMessage());
        }
    }

    /**
     * 图表 spec 快照节点。
     *
     * @param chart 图表
     * @return JSON 节点
     */
    private ObjectNode chartNode(BiChart chart) {
        ObjectNode node = objectMapper.createObjectNode();
        node.put("id", String.valueOf(chart.getId()));
        node.put("code", chart.getCode());
        node.put("name", chart.getName());
        node.put("chartType", chart.getChartType());
        node.put("datasetId", String.valueOf(chart.getDatasetId()));
        node.put("slotJson", chart.getSlotJson());
        node.put("styleJson", chart.getStyleJson());
        node.put("filterJson", chart.getFilterJson());
        node.put("topN", chart.getTopN());
        return node;
    }

    /**
     * 数据集快照节点（含字段快照）。
     *
     * @param dataset 数据集
     * @param fields 字段
     * @return JSON 节点
     */
    private ObjectNode datasetNode(BiDataset dataset, List<BiDatasetField> fields) {
        ObjectNode node = objectMapper.createObjectNode();
        node.put("id", String.valueOf(dataset.getId()));
        node.put("code", dataset.getCode());
        node.put("name", dataset.getName());
        node.put("datasourceId", String.valueOf(dataset.getDatasourceId()));
        node.put("sourceMode", dataset.getSourceMode());
        node.put("extractTable", dataset.getExtractTable());
        node.put("sqlText", dataset.getSqlText());
        node.put("tenantColumn", dataset.getTenantColumn());
        node.put("scopeType", dataset.getScopeType());
        node.put("scopeColumn", dataset.getScopeColumn());
        ArrayNode fieldNodes = node.putArray("fields");
        for (BiDatasetField field : fields) {
            ObjectNode fieldNode = fieldNodes.addObject();
            fieldNode.put("fieldKey", field.getFieldKey());
            fieldNode.put("fieldLabel", field.getFieldLabel());
            fieldNode.put("sqlType", field.getSqlType());
            fieldNode.put("fieldType", field.getFieldType() == null ? null : field.getFieldType().name());
            fieldNode.put("aggDefault", field.getAggDefault());
            fieldNode.put("format", field.getFormat());
            fieldNode.put("unit", field.getUnit());
            fieldNode.put("sortNo", field.getSortNo());
        }
        return node;
    }

    /**
     * 创建版本对象（版本号在锁内取最大 +1）。
     *
     * @param dashboard 大屏
     * @param snapshotJson 快照 JSON
     * @param remark 备注
     * @return 版本
     */
    private BiDashboardVersion newSnapshot(BiDashboard dashboard, String snapshotJson, String remark) {
        int nextVersionNo = versionRepository.findLatest(dashboard.getId())
                .map(latest -> latest.getVersionNo() + 1).orElse(1);
        BiDashboardVersion version = new BiDashboardVersion();
        version.setDashboardId(dashboard.getId());
        version.setVersionNo(nextVersionNo);
        version.setSnapshotJson(snapshotJson);
        version.setPublishedBy(RequestContextHolder.getUserId());
        version.setPublishedAt(LocalDateTime.now());
        version.setRemark(remark);
        return version;
    }

    /**
     * 插入版本（并发发布撞唯一键时返回可读冲突）。
     *
     * @param version 版本
     */
    private void insertVersion(BiDashboardVersion version) {
        try {
            versionRepository.insert(version);
        } catch (DuplicateKeyException exception) {
            throw BiErrorCode.exception(BiErrorCode.DASHBOARD_VERSION_CONFLICT);
        }
    }

    /**
     * 执行大屏行更新并处理 CAS 失败。
     *
     * @param dashboard 大屏
     * @throws BizException 版本冲突
     */
    private void requireVersionUpdated(BiDashboard dashboard) {
        if (!dashboardRepository.update(dashboard)) {
            throw BiErrorCode.exception(BiErrorCode.DASHBOARD_VERSION_CONFLICT);
        }
    }

    /**
     * 加载已发布快照上下文。
     *
     * @param code 大屏编码
     * @param versionNo 版本号（可空）
     * @return 快照上下文
     */
    private SnapshotContext loadSnapshot(String code, Integer versionNo) {
        BiDashboard dashboard = dashboardRepository.findByCode(code)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DASHBOARD_NOT_FOUND));
        Optional<BiDashboardVersion> target = versionNo == null
                ? versionRepository.findLatest(dashboard.getId())
                : versionRepository.findByDashboardIdAndVersionNo(dashboard.getId(), versionNo);
        BiDashboardVersion version = target.orElseThrow(() -> BiErrorCode.exception(
                versionNo == null ? BiErrorCode.DASHBOARD_NOT_PUBLISHED : BiErrorCode.DASHBOARD_VERSION_NOT_FOUND));
        JsonNode snapshot = readTree(version.getSnapshotJson());
        Drilldown drilldown = drilldown(snapshot, dashboard);
        return new SnapshotContext(dashboard, version, snapshot, drilldown);
    }

    /**
     * 从快照根节点读取布局与设计尺寸。
     *
     * @param root 快照根节点
     * @param dashboard 大屏（缺省值来源）
     * @return 布局信息
     */
    private Drilldown drilldown(JsonNode root, BiDashboard dashboard) {
        JsonNode layoutNode = root.path("layout");
        Drilldown drilldown = new Drilldown();
        drilldown.layoutJson = layoutNode.isMissingNode() || layoutNode.isNull()
                ? DashboardLayoutSupport.write(DashboardLayoutSupport.empty()) : layoutNode.toString();
        drilldown.layoutMode = root.path("layoutMode").asText(dashboard.getLayoutMode());
        drilldown.designWidth = root.path("designWidth").asInt(dashboard.getDesignWidth());
        drilldown.designHeight = root.path("designHeight").asInt(dashboard.getDesignHeight());
        String themeTokens = root.path("themeTokens").asText(null);
        drilldown.themeTokensJson = StringUtils.hasText(themeTokens) ? themeTokens : tokensOf(dashboard.getThemeId());
        return drilldown;
    }

    /**
     * 渲染单个图表组件（失败只影响当前组件）。
     *
     * <p>已发布快照的取数结果按「租户 + 大屏 + 版本 + 图表」缓存；
     * 每次取数（含缓存命中与被拦截）都写查询审计。</p>
     *
     * @param context 快照上下文
     * @param component 组件
     * @param tenantId 租户
     * @param datasources 数据源缓存
     * @param trace 取数链路追踪
     * @return 组件数据
     */
    private DashboardComponentDataView renderComponent(SnapshotContext context, DashboardComponent component,
                                                       long tenantId, Map<Long, BiDatasource> datasources,
                                                       QueryTrace trace) {
        DashboardComponentDataView view = new DashboardComponentDataView();
        view.setComponentId(component.getId());
        view.setChartId(component.getChartId());
        Long chartId = parseLong(component.getChartId());
        Long datasetId = null;
        try {
            JsonNode chartNode = context.snapshot.path("charts").path(component.getChartId());
            if (chartNode.isMissingNode()) {
                throw BiErrorCode.exception(BiErrorCode.DASHBOARD_CHART_MISSING,
                        "快照中缺少图表 " + component.getChartId());
            }
            BiChart chart = chartOf(chartNode);
            JsonNode datasetNode = context.snapshot.path("datasets").path(String.valueOf(chart.getDatasetId()));
            if (datasetNode.isMissingNode()) {
                throw BiErrorCode.exception(BiErrorCode.DASHBOARD_CHART_MISSING,
                        "快照中缺少数据集 " + chart.getDatasetId());
            }
            BiDataset dataset = datasetOf(datasetNode);
            datasetId = dataset.getId();
            List<BiDatasetField> fields = fieldsOf(datasetNode.path("fields"));
            view.setChartName(chart.getName());
            view.setChartType(chart.getChartType());
            view.setStyleJson(chart.getStyleJson());
            BiScopeFilter scope = scopeSupport.filterOf(dataset, scopeUserId(trace));
            String cacheKey = renderCacheKey(tenantId, context, component.getChartId(), scope);
            if (properties.getCache().isRenderEnabled()) {
                Optional<String> cached = renderCache.get(cacheKey);
                if (cached.isPresent()) {
                    ChartDataView cachedData = readChartData(cached.get());
                    if (cachedData != null) {
                        cachedData.setCached(true);
                        cachedData.setCostMs(0L);
                        view.setData(cachedData);
                        recordAudit(context, component, trace, tenantId, datasetId, null, null,
                                dataset.getScopeType(), scope.digest(), cachedData.getTotal(), 0L);
                        return view;
                    }
                }
            }
            BiDatasource datasource = datasources.computeIfAbsent(dataset.getDatasourceId(),
                    key -> datasourceRepository.findById(key).orElse(null));
            if (datasource == null) {
                throw BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND,
                        "组件 " + component.getId() + " 的数据源不存在");
            }
            ChartSlot slot = parseSlot(chart.getSlotJson());
            List<ChartFilter> filters = parseFilters(chart.getFilterJson());
            BiAggregateSource aggSource = preAggregateService
                    .match(dataset, slot, filters).orElse(null);
            CompiledQuery compiled = BiChartQueryCompiler.compile(dataset, datasource.getDialect(), tenantId,
                    fields, chart, slot, filters, properties.getQuery().getMaxRows(), aggSource, scope);
            BiQueryResult result = queryRouter.query(dataset, datasource, compiled.getSql(),
                    compiled.getParams(), compiled.getLimit(), aggSource != null);
            result.setColumns(compiled.getColumns());
            view.setData(BiViewAssembler.toChartDataView(result));
            if (properties.getCache().isRenderEnabled()) {
                renderCache.put(cacheKey, writeChartData(view.getData()),
                        properties.getCache().getRenderTtlSeconds());
            }
            recordAudit(context, component, trace, tenantId, datasetId, compiled.getSql(),
                    compiled.getParams(), dataset.getScopeType(), scope.digest(),
                    view.getData().getTotal(), view.getData().getCostMs());
        } catch (BizException exception) {
            view.setError(exception.getMessage());
            recordBlockedAudit(context, component, trace, tenantId, datasetId, chartId, exception.getMessage());
        } catch (RuntimeException exception) {
            view.setError("组件取数失败，请检查数据集与数据源状态");
            recordBlockedAudit(context, component, trace, tenantId, datasetId, chartId, "组件取数异常");
        }
        return view;
    }

    /**
     * 解析行级范围使用的用户身份。
     *
     * <p>平台内链路优先用请求用户（{@code trace} 可能来自调度线程而没有用户）；
     * 嵌入/匿名链路只信票据载荷，不回落请求上下文，避免串号。</p>
     *
     * @param trace 取数链路追踪
     * @return 用户 ID；无法确定返回 {@code null}（行级范围数据集将失败关闭）
     */
    private Long scopeUserId(QueryTrace trace) {
        if (trace.getUserId() != null) {
            return trace.getUserId();
        }
        return trace.getChannel() == com.bluewhale.bi.domain.model.QueryChannel.ADMIN
                ? RequestContextHolder.getUserId() : null;
    }

    /**
     * 渲染缓存键（租户隔离 + 版本隔离 + 行级范围隔离）。
     *
     * @param tenantId 租户
     * @param context 快照上下文
     * @param chartId 图表 ID 文本
     * @param scope 行级范围条件
     * @return 缓存键
     */
    private String renderCacheKey(long tenantId, SnapshotContext context, String chartId,
                                  BiScopeFilter scope) {
        return tenantId + ":" + context.dashboard.getId() + ":"
                + context.version.getVersionNo() + ":" + chartId + ":" + scope.digest();
    }

    /**
     * 序列化图表数据用于缓存。
     *
     * @param data 图表数据
     * @return JSON；失败返回 {@code null}
     */
    private String writeChartData(ChartDataView data) {
        try {
            return objectMapper.writeValueAsString(data);
        } catch (JsonProcessingException exception) {
            return null;
        }
    }

    /**
     * 反序列化缓存中的图表数据。
     *
     * @param json 缓存 JSON
     * @return 图表数据；内容非法返回 {@code null}（按未命中处理）
     */
    private ChartDataView readChartData(String json) {
        try {
            return objectMapper.readValue(json, ChartDataView.class);
        } catch (JsonProcessingException exception) {
            return null;
        }
    }

    /**
     * 写成功取数审计。
     *
     * @param context 快照上下文
     * @param component 组件
     * @param trace 链路追踪
     * @param tenantId 租户
     * @param datasetId 数据集
     * @param sql 原始 SQL（仅用于摘要）
     * @param params 绑定参数（仅用于摘要）
     * @param scopeType 数据范围类型
     * @param scopeKey 行级范围摘要
     * @param rows 返回行数
     * @param costMs 耗时
     */
    private void recordAudit(SnapshotContext context, DashboardComponent component, QueryTrace trace,
                             long tenantId, Long datasetId, String sql, List<Object> params,
                             String scopeType, String scopeKey, int rows, long costMs) {
        QueryAuditEntry entry = auditEntry(context, component, trace, tenantId, datasetId);
        entry.setSql(sql);
        entry.setParams(params);
        entry.setScopeType(scopeType);
        entry.setScopeKey(scopeKey);
        entry.setRowCount(rows);
        entry.setCostMs(costMs);
        queryAuditService.record(entry);
    }

    /**
     * 写被拦截审计。
     *
     * @param context 快照上下文
     * @param component 组件
     * @param trace 链路追踪
     * @param tenantId 租户
     * @param datasetId 数据集（可能尚未解析）
     * @param chartId 图表主键（可能为空）
     * @param reason 拦截原因
     */
    private void recordBlockedAudit(SnapshotContext context, DashboardComponent component, QueryTrace trace,
                                    long tenantId, Long datasetId, Long chartId, String reason) {
        QueryAuditEntry entry = auditEntry(context, component, trace, tenantId, datasetId);
        if (entry.getChartId() == null) {
            entry.setChartId(chartId);
        }
        queryAuditService.recordBlocked(entry, reason);
    }

    /**
     * 组装审计条目公共字段。
     *
     * @param context 快照上下文
     * @param component 组件
     * @param trace 链路追踪
     * @param tenantId 租户
     * @param datasetId 数据集
     * @return 审计条目
     */
    private QueryAuditEntry auditEntry(SnapshotContext context, DashboardComponent component, QueryTrace trace,
                                       long tenantId, Long datasetId) {
        QueryTrace source = trace == null ? QueryTrace.admin() : trace;
        QueryAuditEntry entry = QueryAuditEntry.of(source.getChannel());
        entry.setTenantId(tenantId);
        entry.setUserId(source.getUserId());
        entry.setDashboardId(context.dashboard.getId());
        entry.setChartId(parseLong(component.getChartId()));
        entry.setDatasetId(datasetId);
        entry.setShareCode(source.getShareCode());
        entry.setClientIp(source.getClientIp());
        entry.setUserAgent(source.getUserAgent());
        entry.setAnonymous(source.isAnonymous());
        return entry;
    }

    /**
     * 解析主键文本（非法返回 {@code null}）。
     *
     * @param value 主键文本
     * @return 主键
     */
    private Long parseLong(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return Long.valueOf(value.trim());
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    /**
     * 校验主题可用（存在且启用）。
     *
     * @param themeId 主题主键（可空）
     * @throws BizException 主题不可用
     */
    private void requireThemeUsable(Long themeId) {
        if (themeId == null) {
            return;
        }
        BiTheme theme = themeRepository.findById(themeId)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.THEME_NOT_FOUND));
        if (theme.getStatus() != STATUS_ENABLED) {
            throw BiErrorCode.exception(BiErrorCode.THEME_CONFIG_INVALID, "主题已停用，无法绑定");
        }
    }

    /**
     * 校验目录存在。
     *
     * @param folderId 目录主键（可空）
     * @throws BizException 目录不存在
     */
    private void requireFolderExists(Long folderId) {
        if (folderId == null || folderRepository.findById(folderId).isPresent()) {
            return;
        }
        throw BiErrorCode.exception(BiErrorCode.FOLDER_NOT_FOUND);
    }

    /**
     * 读取主题 token JSON（主题不存在返回 {@code null}）。
     *
     * @param themeId 主题主键
     * @return token JSON
     */
    private String tokensOf(Long themeId) {
        if (themeId == null) {
            return null;
        }
        return themeRepository.findById(themeId).map(BiTheme::getTokensJson).orElse(null);
    }

    /**
     * 快照图表节点转图表对象。
     *
     * @param node 快照节点
     * @return 图表
     */
    private BiChart chartOf(JsonNode node) {
        BiChart chart = new BiChart();
        chart.setId(Long.valueOf(node.path("id").asText()));
        chart.setDatasetId(Long.valueOf(node.path("datasetId").asText()));
        chart.setName(node.path("name").asText(null));
        chart.setChartType(node.path("chartType").asText("bar"));
        chart.setSlotJson(textOrNull(node.path("slotJson").asText(null)));
        chart.setStyleJson(textOrNull(node.path("styleJson").asText(null)));
        chart.setFilterJson(textOrNull(node.path("filterJson").asText(null)));
        chart.setTopN(node.path("topN").isNumber() ? node.path("topN").asInt() : null);
        return chart;
    }

    /**
     * 快照数据集节点转数据集对象。
     *
     * @param node 快照节点
     * @return 数据集
     */
    private BiDataset datasetOf(JsonNode node) {
        BiDataset dataset = new BiDataset();
        dataset.setId(Long.valueOf(node.path("id").asText()));
        dataset.setCode(node.path("code").asText(null));
        dataset.setName(node.path("name").asText(null));
        dataset.setDatasourceId(Long.valueOf(node.path("datasourceId").asText()));
        dataset.setSourceMode(node.path("sourceMode").asText("DIRECT"));
        dataset.setExtractTable(textOrNull(node.path("extractTable").asText(null)));
        dataset.setSqlText(node.path("sqlText").asText());
        dataset.setTenantColumn(node.path("tenantColumn").asText("tenant_id"));
        dataset.setScopeType(node.path("scopeType").asText("TENANT"));
        dataset.setScopeColumn(textOrNull(node.path("scopeColumn").asText(null)));
        return dataset;
    }

    /**
     * 快照字段节点转字段对象。
     *
     * @param node 字段数组节点
     * @return 字段列表
     */
    private List<BiDatasetField> fieldsOf(JsonNode node) {
        List<BiDatasetField> fields = new ArrayList<>();
        if (!node.isArray()) {
            return fields;
        }
        for (JsonNode fieldNode : node) {
            BiDatasetField field = new BiDatasetField();
            field.setFieldKey(fieldNode.path("fieldKey").asText());
            field.setFieldLabel(fieldNode.path("fieldLabel").asText(null));
            field.setSqlType(fieldNode.path("sqlType").asText(null));
            field.setFieldType(parseFieldType(fieldNode.path("fieldType").asText(null)));
            field.setAggDefault(fieldNode.path("aggDefault").asText(null));
            field.setFormat(fieldNode.path("format").asText(null));
            field.setUnit(fieldNode.path("unit").asText(null));
            field.setSortNo(fieldNode.path("sortNo").asInt(0));
            fields.add(field);
        }
        return fields;
    }

    /**
     * 解析字段角色（未知回落维度）。
     *
     * @param value 字段角色文本
     * @return 字段角色
     */
    private DatasetFieldType parseFieldType(String value) {
        if (!StringUtils.hasText(value)) {
            return DatasetFieldType.DIMENSION;
        }
        try {
            return DatasetFieldType.valueOf(value);
        } catch (IllegalArgumentException exception) {
            return DatasetFieldType.DIMENSION;
        }
    }

    /**
     * 解析槽位 JSON。
     *
     * @param slotJson 槽位 JSON
     * @return 槽位（空输入返回空槽位）
     */
    private ChartSlot parseSlot(String slotJson) {
        if (!StringUtils.hasText(slotJson)) {
            return new ChartSlot();
        }
        try {
            ChartSlot slot = objectMapper.readValue(slotJson, ChartSlot.class);
            return slot == null ? new ChartSlot() : slot;
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(BiErrorCode.CHART_SLOT_INVALID, exception.getOriginalMessage());
        }
    }

    /**
     * 解析过滤条件 JSON。
     *
     * @param filterJson 过滤 JSON
     * @return 过滤条件（恒非空）
     */
    private List<ChartFilter> parseFilters(String filterJson) {
        if (!StringUtils.hasText(filterJson)) {
            return new ArrayList<>();
        }
        try {
            List<ChartFilter> filters = objectMapper.readValue(filterJson, new TypeReference<List<ChartFilter>>() {
            });
            return filters == null ? new ArrayList<>() : filters;
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(BiErrorCode.CHART_FILTER_INVALID, exception.getOriginalMessage());
        }
    }

    /**
     * 解析 JSON 文本。
     *
     * @param json JSON
     * @return 根节点
     */
    private JsonNode readTree(String json) {
        try {
            JsonNode node = objectMapper.readTree(json);
            if (node == null || !node.isObject()) {
                throw BiErrorCode.exception(BiErrorCode.DASHBOARD_VERSION_NOT_FOUND, "快照内容为空");
            }
            return node;
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(BiErrorCode.DASHBOARD_VERSION_NOT_FOUND, exception.getOriginalMessage());
        }
    }

    /**
     * 按主键加载大屏。
     *
     * @param id 主键
     * @return 大屏
     * @throws BizException 不存在
     */
    private BiDashboard requireDashboard(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.DASHBOARD_NOT_FOUND);
        }
        return dashboardRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DASHBOARD_NOT_FOUND));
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

    /**
     * 已发布快照上下文。
     */
    private static final class SnapshotContext {

        /** 大屏 */
        private final BiDashboard dashboard;

        /** 版本 */
        private final BiDashboardVersion version;

        /** 快照根节点 */
        private final JsonNode snapshot;

        /** 布局 JSON */
        private final String layoutJson;

        /** 布局模式 */
        private final String layoutMode;

        /** 设计稿宽 */
        private final int designWidth;

        /** 设计稿高 */
        private final int designHeight;

        /** 主题 token JSON */
        private final String themeTokensJson;

        /**
         * 构造快照上下文。
         *
         * @param dashboard 大屏
         * @param version 版本
         * @param snapshot 快照根节点
         * @param drilldown 布局信息
         */
        private SnapshotContext(BiDashboard dashboard, BiDashboardVersion version,
                                JsonNode snapshot, Drilldown drilldown) {
            this.dashboard = dashboard;
            this.version = version;
            this.snapshot = snapshot;
            this.layoutJson = drilldown.layoutJson;
            this.layoutMode = drilldown.layoutMode;
            this.designWidth = drilldown.designWidth;
            this.designHeight = drilldown.designHeight;
            this.themeTokensJson = drilldown.themeTokensJson;
        }
    }

    /**
     * 从快照提取的布局信息。
     */
    private static final class Drilldown {

        /** 布局 JSON */
        private String layoutJson;

        /** 布局模式 */
        private String layoutMode;

        /** 设计稿宽 */
        private int designWidth;

        /** 设计稿高 */
        private int designHeight;

        /** 主题 token JSON */
        private String themeTokensJson;
    }
}
