package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.ChartSaveCommand;
import com.bluewhale.bi.application.service.BiChartService;
import com.bluewhale.bi.application.service.BiPreAggregateService;
import com.bluewhale.bi.application.service.BiQueryAuditService;
import com.bluewhale.bi.application.support.BiQueryRouter;
import com.bluewhale.bi.application.support.BiScopeSupport;
import com.bluewhale.bi.application.support.BiViewAssembler;
import com.bluewhale.bi.application.support.QueryAuditEntry;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.ChartView;
import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.BiChart;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartSlot;
import com.bluewhale.bi.domain.model.ChartType;
import com.bluewhale.bi.domain.preagg.BiAggregateSource;
import com.bluewhale.bi.domain.model.QueryChannel;
import com.bluewhale.bi.domain.query.BiChartQueryCompiler;
import com.bluewhale.bi.domain.query.CompiledQuery;
import com.bluewhale.bi.domain.repository.BiChartRepository;
import com.bluewhale.bi.domain.repository.BiDatasetFieldRepository;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.common.context.RequestContextHolder;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.JsonProcessingException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * BI 图表用例实现。
 *
 * <p>保存链路：解析 JSON → 字段白名单校验（维度/度量/过滤/排序/TOP N）→ 序列化规范化落库。
 * 取数链路：读配置 → 重新编译 SQL（租户参数固定第一位）→ 只读连接执行。图表配置本身
 * 永远不承载 SQL，因此配置层的任何输入都不会成为注入点。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class BiChartServiceImpl implements BiChartService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    private final BiChartRepository chartRepository;

    private final BiDatasetRepository datasetRepository;

    private final BiDatasetFieldRepository fieldRepository;

    private final BiDatasourceRepository datasourceRepository;

    private final BiQueryRouter queryRouter;

    private final BiScopeSupport scopeSupport;

    private final BiProperties properties;

    private final BiQueryAuditService queryAuditService;

    private final BiPreAggregateService preAggregateService;

    /** 图表 JSON 解析器（服务内自持，避免依赖外部 Jackson 配置） */
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public PageResult<ChartView> page(int current, int size, String keyword, Long datasetId) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<BiChart> charts = chartRepository.page(keyword, datasetId, pageNo, pageSize);
        Map<Long, BiDataset> datasets = loadDatasets(charts);
        List<ChartView> records = charts.stream()
                .map(chart -> BiViewAssembler.toChartView(chart, datasets.get(chart.getDatasetId())))
                .toList();
        return PageResult.of(records, chartRepository.count(keyword, datasetId), pageNo, pageSize);
    }

    @Override
    public ChartView detail(Long id) {
        TenantContext.requireId();
        BiChart chart = requireChart(id);
        return BiViewAssembler.toChartView(chart, requireDataset(chart.getDatasetId()));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ChartView create(ChartSaveCommand command) {
        TenantContext.requireId();
        if (chartRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.CHART_CODE_CONFLICT);
        }
        BiDataset dataset = requireDataset(command.getDatasetId());
        List<BiDatasetField> fields = fieldRepository.listByDatasetId(dataset.getId());
        ChartConfig config = buildConfig(command, fields);
        BiChart chart = new BiChart();
        apply(chart, command, config);
        chartRepository.insert(chart);
        return BiViewAssembler.toChartView(chart, dataset);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public ChartView update(Long id, ChartSaveCommand command) {
        TenantContext.requireId();
        BiChart chart = requireChart(id);
        boolean codeChanged = !chart.getCode().equals(command.getCode());
        if (codeChanged && chartRepository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.CHART_CODE_CONFLICT);
        }
        BiDataset dataset = requireDataset(command.getDatasetId());
        List<BiDatasetField> fields = fieldRepository.listByDatasetId(dataset.getId());
        ChartConfig config = buildConfig(command, fields);
        apply(chart, command, config);
        chartRepository.update(chart);
        return BiViewAssembler.toChartView(chart, dataset);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void delete(Long id) {
        TenantContext.requireId();
        requireChart(id);
        chartRepository.deleteById(id);
    }

    @Override
    public ChartDataView previewData(Long id) {
        return previewData(id, RequestContextHolder.getUserId());
    }

    @Override
    public ChartDataView previewData(Long id, Long userId) {
        long tenantId = TenantContext.requireId();
        BiChart chart = null;
        BiDataset dataset = null;
        try {
            chart = requireChart(id);
            dataset = requireDataset(chart.getDatasetId());
            BiDatasource datasource = requireDatasource(dataset.getDatasourceId());
            List<BiDatasetField> fields = fieldRepository.listByDatasetId(dataset.getId());
            ChartSlot slot = parseSlot(chart.getSlotJson(), chart.getTopN());
            List<ChartFilter> filters = parseFilters(chart.getFilterJson());
            ChartType type = ChartType.fromCode(chart.getChartType());
            BiChartQueryCompiler.validate(type, slot, filters, fields);
            BiScopeFilter scope = scopeSupport.filterOf(dataset, userId);
            BiAggregateSource aggSource = preAggregateService
                    .match(dataset, slot, filters).orElse(null);
            CompiledQuery compiled = BiChartQueryCompiler.compile(dataset, datasource.getDialect(), tenantId,
                    fields, chart, slot, filters, properties.getQuery().getMaxRows(), aggSource, scope);
            BiQueryResult result = queryRouter.query(dataset, datasource, compiled.getSql(),
                    compiled.getParams(), compiled.getLimit(), aggSource != null);
            result.setColumns(compiled.getColumns());
            ChartDataView view = BiViewAssembler.toChartDataView(result);
            recordPreviewAudit(tenantId, chart, dataset, compiled, view, scope);
            return view;
        } catch (BizException exception) {
            recordPreviewBlocked(tenantId, chart, dataset, exception.getMessage());
            throw exception;
        }
    }

    /**
     * 记录图表预览成功审计。
     *
     * @param tenantId 租户
     * @param chart 图表
     * @param dataset 数据集
     * @param compiled 编译结果
     * @param view 取数结果
     * @param scope 行级范围条件
     */
    private void recordPreviewAudit(long tenantId, BiChart chart, BiDataset dataset,
                                    CompiledQuery compiled, ChartDataView view, BiScopeFilter scope) {
        QueryAuditEntry entry = QueryAuditEntry.of(QueryChannel.ADMIN);
        entry.setTenantId(tenantId);
        entry.setUserId(RequestContextHolder.getUserId());
        entry.setChartId(chart.getId());
        entry.setDatasetId(dataset.getId());
        entry.setSql(compiled.getSql());
        entry.setParams(compiled.getParams());
        entry.setScopeType(dataset.getScopeType());
        entry.setScopeKey(scope.digest());
        entry.setRowCount(view.getTotal());
        entry.setCostMs(view.getCostMs());
        queryAuditService.record(entry);
    }

    /**
     * 记录图表预览被拦截审计。
     *
     * @param tenantId 租户
     * @param chart 图表（可能尚未解析）
     * @param dataset 数据集（可能尚未解析）
     * @param reason 拦截原因
     */
    private void recordPreviewBlocked(long tenantId, BiChart chart, BiDataset dataset, String reason) {
        QueryAuditEntry entry = QueryAuditEntry.of(QueryChannel.ADMIN);
        entry.setTenantId(tenantId);
        if (chart != null) {
            entry.setChartId(chart.getId());
        }
        if (dataset != null) {
            entry.setDatasetId(dataset.getId());
            entry.setScopeType(dataset.getScopeType());
        }
        queryAuditService.recordBlocked(entry, reason);
    }

    /**
     * 解析并校验保存命令中的图表配置。
     *
     * @param command 保存命令
     * @param fields 数据集字段
     * @return 规范化后的配置
     * @throws BizException 配置非法
     */
    private ChartConfig buildConfig(ChartSaveCommand command, List<BiDatasetField> fields) {
        ChartType type = ChartType.fromCode(command.getChartType());
        ChartSlot slot = parseSlot(command.getSlotJson(), command.getTopN());
        List<ChartFilter> filters = parseFilters(command.getFilterJson());
        BiChartQueryCompiler.validate(type, slot, filters, fields);
        ChartConfig config = new ChartConfig();
        config.slot = slot;
        config.filters = filters;
        config.slotJson = writeJson(slot, BiErrorCode.CHART_SLOT_INVALID);
        config.filterJson = filters.isEmpty() ? null : writeJson(filters, BiErrorCode.CHART_FILTER_INVALID);
        config.styleJson = normalizeStyle(command.getStyleJson());
        return config;
    }

    /**
     * 解析槽位 JSON，并用命令中的 TOP N 覆盖。
     *
     * @param slotJson 槽位 JSON
     * @param topN TOP N（可空）
     * @return 槽位
     * @throws BizException JSON 非法
     */
    private ChartSlot parseSlot(String slotJson, Integer topN) {
        ChartSlot slot = new ChartSlot();
        if (StringUtils.hasText(slotJson)) {
            try {
                ChartSlot parsed = objectMapper.readValue(slotJson, ChartSlot.class);
                if (parsed != null) {
                    slot = parsed;
                }
            } catch (JsonProcessingException exception) {
                throw BiErrorCode.exception(BiErrorCode.CHART_SLOT_INVALID, exception.getOriginalMessage());
            }
        }
        slot.setTopN(topN);
        return slot;
    }

    /**
     * 解析过滤条件 JSON。
     *
     * @param filterJson 过滤 JSON
     * @return 过滤条件（恒非空）
     * @throws BizException JSON 非法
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
     * 校验并规范化样式 JSON（只接受对象，未知 key 由前端白名单过滤）。
     *
     * @param styleJson 样式 JSON
     * @return 规范化后的 JSON；空输入返回 {@code null}
     * @throws BizException JSON 非法或不是对象
     */
    private String normalizeStyle(String styleJson) {
        if (!StringUtils.hasText(styleJson)) {
            return null;
        }
        try {
            JsonNode node = objectMapper.readTree(styleJson);
            if (node == null || !node.isObject()) {
                throw BiErrorCode.exception(BiErrorCode.CHART_STYLE_INVALID, "样式必须是 JSON 对象");
            }
            return objectMapper.writeValueAsString(node);
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(BiErrorCode.CHART_STYLE_INVALID, exception.getOriginalMessage());
        }
    }

    /**
     * 序列化对象为 JSON。
     *
     * @param value 对象
     * @param errorCode 失败时的业务错误码
     * @return JSON 文本
     * @throws BizException 序列化失败
     */
    private String writeJson(Object value, int errorCode) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw BiErrorCode.exception(errorCode, exception.getOriginalMessage());
        }
    }

    /**
     * 把命令与配置写入图表。
     *
     * @param chart 图表
     * @param command 保存命令
     * @param config 规范化配置
     */
    private void apply(BiChart chart, ChartSaveCommand command, ChartConfig config) {
        chart.setCode(command.getCode().trim());
        chart.setName(command.getName().trim());
        chart.setDatasetId(command.getDatasetId());
        chart.setChartType(command.getChartType().trim());
        chart.setSlotJson(config.slotJson);
        chart.setFilterJson(config.filterJson);
        chart.setStyleJson(config.styleJson);
        chart.setTopN(command.getTopN());
        chart.setDescription(StringUtils.hasText(command.getDescription())
                ? command.getDescription().trim() : null);
        if (chart.getId() == null) {
            chart.setStatus(1);
        }
    }

    /**
     * 批量加载图表所属数据集（列表页回填编码/名称，避免逐行查库）。
     *
     * @param charts 图表列表
     * @return 数据集主键 → 数据集
     */
    private Map<Long, BiDataset> loadDatasets(List<BiChart> charts) {
        Set<Long> ids = new HashSet<>();
        for (BiChart chart : charts) {
            if (chart.getDatasetId() != null) {
                ids.add(chart.getDatasetId());
            }
        }
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<Long, BiDataset> result = new HashMap<>(ids.size());
        for (BiDataset dataset : datasetRepository.listByIds(ids)) {
            result.put(dataset.getId(), dataset);
        }
        return result;
    }

    /**
     * 按主键加载图表。
     *
     * @param id 主键
     * @return 图表
     * @throws BizException 不存在
     */
    private BiChart requireChart(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.CHART_NOT_FOUND);
        }
        return chartRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.CHART_NOT_FOUND));
    }

    /**
     * 按主键加载数据集。
     *
     * @param id 主键
     * @return 数据集
     * @throws BizException 不存在
     */
    private BiDataset requireDataset(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND);
        }
        return datasetRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND));
    }

    /**
     * 按主键加载数据源。
     *
     * @param id 主键
     * @return 数据源
     * @throws BizException 不存在
     */
    private BiDatasource requireDatasource(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND);
        }
        return datasourceRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND));
    }

    /**
     * 规范化后的图表配置。
     */
    private static final class ChartConfig {

        /** 槽位 */
        private ChartSlot slot;

        /** 过滤条件 */
        private List<ChartFilter> filters;

        /** 规范化槽位 JSON */
        private String slotJson;

        /** 规范化过滤 JSON */
        private String filterJson;

        /** 规范化样式 JSON */
        private String styleJson;
    }
}
