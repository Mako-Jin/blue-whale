package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.PreAggregateSaveCommand;
import com.bluewhale.bi.application.service.BiPreAggregateService;
import com.bluewhale.bi.application.support.BiQueryRouter;
import com.bluewhale.bi.application.view.PreAggregateView;
import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.AggregateType;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiPreAggregate;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartSlot;
import com.bluewhale.bi.domain.model.DatasetFieldType;
import com.bluewhale.bi.domain.model.PreAggregateMeasure;
import com.bluewhale.bi.domain.preagg.AggColumn;
import com.bluewhale.bi.domain.preagg.BiAggregateSource;
import com.bluewhale.bi.domain.preagg.BiPreAggregateMatcher;
import com.bluewhale.bi.domain.preagg.BiPreAggregateNames;
import com.bluewhale.bi.domain.preagg.BiPreAggregateStore;
import com.bluewhale.bi.domain.query.BiQuerySources;
import com.bluewhale.bi.domain.repository.BiDatasetFieldRepository;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.domain.repository.BiPreAggregateRepository;
import com.bluewhale.bi.domain.scope.BiScopeRules;
import com.bluewhale.bi.domain.sql.BiSqlGuard;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * BI 预聚合用例实现。
 *
 * <p><b>刷新口径</b>：{@code DELETE 本租户 + INSERT SELECT 重新聚合}，在同一事务内完成；
 * 汇总表按「租户列 + 维度列 + 度量列」建，度量列名沿用字段键，值是该维度组合上的聚合结果。</p>
 *
 * <p><b>命中口径</b>：图表维度必须被预聚合维度覆盖、度量聚合必须一致、过滤字段必须都是维度，
 * 三条缺一即回落明细。宁可慢也不能让大屏读到错误的聚合数。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BiPreAggregateServiceImpl implements BiPreAggregateService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    /** 维度数量上限 */
    private static final int MAX_DIMENSIONS = 10;

    /** 度量数量上限 */
    private static final int MAX_MEASURES = 10;

    /** 手动刷新 */
    private static final String MODE_MANUAL = "MANUAL";

    /** 定时刷新 */
    private static final String MODE_CRON = "CRON";

    /** 从未刷新 */
    private static final String STATUS_NEVER = "NEVER";

    /** 刷新成功 */
    private static final String STATUS_SUCCESS = "SUCCESS";

    /** 刷新失败 */
    private static final String STATUS_FAILED = "FAILED";

    /** 错误信息入库长度上限 */
    private static final int MAX_ERROR_LENGTH = 900;

    /** 可二次汇总的聚合 */
    private static final Set<AggregateType> SUMMABLE = Set.of(
            AggregateType.SUM, AggregateType.COUNT, AggregateType.MAX, AggregateType.MIN);

    private final BiPreAggregateRepository repository;

    private final BiDatasetRepository datasetRepository;

    private final BiDatasetFieldRepository fieldRepository;

    private final BiDatasourceRepository datasourceRepository;

    private final BiPreAggregateStore store;

    private final BiQueryRouter queryRouter;

    private final BiProperties properties;

    @Override
    public PageResult<PreAggregateView> page(int current, int size, Long datasetId, Integer status) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<BiPreAggregate> aggregates = repository.page(datasetId, status, pageNo, pageSize);
        Map<Long, BiDataset> datasets = loadDatasets(aggregates);
        List<PreAggregateView> records = aggregates.stream()
                .map(item -> toView(item, datasets.get(item.getDatasetId())))
                .toList();
        return PageResult.of(records, repository.count(datasetId, status), pageNo, pageSize);
    }

    @Override
    public PreAggregateView detail(Long id) {
        TenantContext.requireId();
        BiPreAggregate aggregate = require(id);
        return toView(aggregate, datasetRepository.findById(aggregate.getDatasetId()).orElse(null));
    }

    @Override
    public PreAggregateView create(PreAggregateSaveCommand command) {
        TenantContext.requireId();
        if (repository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_CODE_CONFLICT);
        }
        BiDataset dataset = requireDataset(command.getDatasetId());
        requireRowScopeSupported(dataset);
        List<BiDatasetField> fields = requireFields(dataset.getId());
        List<String> dimensions = normalizeDimensions(dataset, fields, command.getDimensions());
        List<PreAggregateMeasure> measures = normalizeMeasures(dataset, fields, command.getMeasures());
        BiPreAggregate aggregate = new BiPreAggregate();
        aggregate.setDatasetId(dataset.getId());
        aggregate.setCode(command.getCode().trim());
        aggregate.setName(command.getName().trim());
        aggregate.setDimensions(dimensions);
        aggregate.setMeasures(measures);
        applySchedule(aggregate, command);
        aggregate.setStatus(normalizeStatus(command.getStatus()));
        aggregate.setLastStatus(STATUS_NEVER);
        aggregate.setLastRows(0L);
        aggregate.setLastCostMs(0L);
        aggregate.setDescription(StringUtils.hasText(command.getDescription())
                ? command.getDescription().trim() : null);
        repository.insert(aggregate);
        String table = BiPreAggregateNames.tableName(aggregate.getId(), aggregate.getCode());
        store.ensureTable(table, tenantColumn(dataset), buildColumns(fields, dimensions, measures));
        aggregate.setAggTable(table);
        repository.update(aggregate);
        return toView(aggregate, dataset);
    }

    @Override
    public PreAggregateView update(Long id, PreAggregateSaveCommand command) {
        TenantContext.requireId();
        BiPreAggregate aggregate = require(id);
        if (!aggregate.getCode().equals(command.getCode().trim())
                && repository.findByCode(command.getCode()).isPresent()) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_CODE_CONFLICT);
        }
        BiDataset dataset = requireDataset(command.getDatasetId());
        requireRowScopeSupported(dataset);
        List<BiDatasetField> fields = requireFields(dataset.getId());
        List<String> dimensions = normalizeDimensions(dataset, fields, command.getDimensions());
        List<PreAggregateMeasure> measures = normalizeMeasures(dataset, fields, command.getMeasures());
        boolean datasetChanged = !dataset.getId().equals(aggregate.getDatasetId());
        aggregate.setDatasetId(dataset.getId());
        aggregate.setCode(command.getCode().trim());
        aggregate.setName(command.getName().trim());
        aggregate.setDimensions(dimensions);
        aggregate.setMeasures(measures);
        applySchedule(aggregate, command);
        if (command.getStatus() != null) {
            aggregate.setStatus(normalizeStatus(command.getStatus()));
        }
        aggregate.setDescription(StringUtils.hasText(command.getDescription())
                ? command.getDescription().trim() : null);
        if (datasetChanged || !StringUtils.hasText(aggregate.getAggTable())) {
            dropTableQuietly(aggregate.getAggTable());
            aggregate.setAggTable(BiPreAggregateNames.tableName(aggregate.getId(), aggregate.getCode()));
        }
        BiPreAggregateStore.EnsureResult result = store.ensureTable(aggregate.getAggTable(),
                tenantColumn(dataset), buildColumns(fields, dimensions, measures));
        if (result != BiPreAggregateStore.EnsureResult.KEPT) {
            aggregate.setLastStatus(STATUS_NEVER);
            aggregate.setLastRows(0L);
            aggregate.setLastError(null);
        }
        repository.update(aggregate);
        return toView(aggregate, dataset);
    }

    @Override
    public void delete(Long id) {
        TenantContext.requireId();
        BiPreAggregate aggregate = require(id);
        dropTableQuietly(aggregate.getAggTable());
        repository.deleteById(id);
    }

    @Override
    public PreAggregateView refresh(Long id) {
        TenantContext.requireId();
        BiPreAggregate aggregate = require(id);
        refreshInternal(aggregate);
        return toView(aggregate, datasetRepository.findById(aggregate.getDatasetId()).orElse(null));
    }

    @Override
    public long refreshForSchedule(Long id) {
        BiPreAggregate aggregate = require(id);
        refreshInternal(aggregate);
        return aggregate.getLastRows();
    }

    @Override
    public Optional<BiAggregateSource> match(BiDataset dataset, ChartSlot slot, List<ChartFilter> filters) {
        if (dataset == null || dataset.getId() == null || BiScopeRules.isRowScoped(dataset.getScopeType())) {
            return Optional.empty();
        }
        Long datasetId = dataset.getId();
        TenantContext.requireId();
        List<BiPreAggregate> aggregates = repository.listByDatasetId(datasetId).stream()
                .filter(BiPreAggregate::isEnabled)
                .toList();
        if (aggregates.isEmpty()) {
            return Optional.empty();
        }
        List<BiDatasetField> fields = fieldRepository.listByDatasetId(datasetId);
        if (fields == null || fields.isEmpty()) {
            return Optional.empty();
        }
        for (BiPreAggregate aggregate : aggregates) {
            Optional<BiAggregateSource> matched = BiPreAggregateMatcher.match(aggregate, slot, filters, fields);
            if (matched.isPresent()) {
                return matched;
            }
        }
        return Optional.empty();
    }

    @Override
    public void removeForDataset(Long datasetId) {
        if (datasetId == null) {
            return;
        }
        for (BiPreAggregate aggregate : repository.listByDatasetId(datasetId)) {
            dropTableQuietly(aggregate.getAggTable());
            repository.deleteById(aggregate.getId());
        }
    }

    /**
     * 执行一次刷新（同步）；失败写回 {@code last_status / last_error} 后上抛。
     *
     * @param aggregate 预聚合定义
     */
    private void refreshInternal(BiPreAggregate aggregate) {
        BiDataset dataset = datasetRepository.findById(aggregate.getDatasetId())
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND));
        List<BiDatasetField> fields = requireFields(dataset.getId());
        List<String> dimensions = normalizeDimensions(dataset, fields, aggregate.getDimensions());
        List<PreAggregateMeasure> measures = normalizeMeasures(dataset, fields, aggregate.getMeasures());
        String table = StringUtils.hasText(aggregate.getAggTable())
                ? BiPreAggregateNames.requireTable(aggregate.getAggTable())
                : BiPreAggregateNames.tableName(aggregate.getId(), aggregate.getCode());
        aggregate.setAggTable(table);
        String tenantColumn = tenantColumn(dataset);
        long tenantId = TenantContext.requireId();
        long start = System.currentTimeMillis();
        try {
            List<AggColumn> columns = buildColumns(fields, dimensions, measures);
            store.ensureTable(table, tenantColumn, columns);
            String sql = aggregateSql(dataset, dimensions, measures, tenantColumn);
            int maxRows = Math.max(1, properties.getPreAggregate().getMaxRows());
            BiQueryResult result = queryRouter.query(dataset, requireDatasource(dataset.getDatasourceId()),
                    sql, List.of(tenantId), maxRows);
            List<List<Object>> rows = result.getRows() == null ? List.of() : result.getRows();
            if (rows.size() >= maxRows) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_REFRESH_FAILED,
                        "维度组合超过 " + maxRows + " 行，请增加维度粒度或改用 EXTRACT 数据集");
            }
            int written = store.replace(table, tenantColumn, columns, tenantId, rows);
            aggregate.setLastStatus(STATUS_SUCCESS);
            aggregate.setLastRows(written);
            aggregate.setLastCostMs(System.currentTimeMillis() - start);
            aggregate.setLastError(null);
            aggregate.setLastRefreshAt(LocalDateTime.now());
            repository.update(aggregate);
            log.info("BI 预聚合刷新完成: id={}, datasetId={}, table={}, rows={}",
                    aggregate.getId(), dataset.getId(), table, written);
        } catch (RuntimeException exception) {
            long cost = System.currentTimeMillis() - start;
            aggregate.setLastStatus(STATUS_FAILED);
            aggregate.setLastRows(0L);
            aggregate.setLastCostMs(cost);
            aggregate.setLastError(truncate(messageOf(exception)));
            aggregate.setLastRefreshAt(LocalDateTime.now());
            repository.update(aggregate);
            log.warn("BI 预聚合刷新失败: id={}, datasetId={}, reason={}",
                    aggregate.getId(), dataset.getId(), messageOf(exception));
            if (exception instanceof BizException bizException) {
                throw bizException;
            }
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_REFRESH_FAILED, messageOf(exception));
        }
    }

    /**
     * 构建刷新 SQL（服务端拼装，标识符已校验，值只绑定租户）。
     *
     * @param dataset 数据集
     * @param dimensions 维度
     * @param measures 度量
     * @param tenantColumn 租户列
     * @return SQL
     */
    private String aggregateSql(BiDataset dataset, List<String> dimensions,
                                List<PreAggregateMeasure> measures, String tenantColumn) {
        StringBuilder sql = new StringBuilder("SELECT ");
        for (int index = 0; index < dimensions.size(); index++) {
            if (index > 0) {
                sql.append(", ");
            }
            sql.append("bi_ds.").append(quote(dimensions.get(index)));
        }
        for (int index = 0; index < measures.size(); index++) {
            PreAggregateMeasure measure = measures.get(index);
            if (index > 0 || !dimensions.isEmpty()) {
                sql.append(", ");
            }
            AggregateType agg = AggregateType.fromCode(measure.getAgg());
            sql.append(agg.getCode()).append("(bi_ds.").append(quote(measure.getField()))
                    .append(") AS ").append(quote(measure.getField()));
        }
        sql.append(" FROM (\n").append(BiQuerySources.source(dataset))
                .append("\n) bi_ds WHERE bi_ds.").append(quote(tenantColumn)).append(" = ?");
        if (!dimensions.isEmpty()) {
            sql.append(" GROUP BY ");
            for (int index = 0; index < dimensions.size(); index++) {
                if (index > 0) {
                    sql.append(", ");
                }
                sql.append("bi_ds.").append(quote(dimensions.get(index)));
            }
        }
        return sql.toString();
    }

    /**
     * 归一化维度：必须是数据集字段、不得是租户列、不得重复。
     *
     * @param dataset 数据集
     * @param fields 数据集字段
     * @param dimensions 原始维度
     * @return 归一化后的字段键
     */
    private List<String> normalizeDimensions(BiDataset dataset, List<BiDatasetField> fields,
                                             List<String> dimensions) {
        List<String> result = new ArrayList<>();
        if (dimensions == null) {
            return result;
        }
        String tenantColumn = tenantColumn(dataset);
        Set<String> seen = new HashSet<>();
        Map<String, BiDatasetField> index = indexFields(fields);
        for (String dimension : dimensions) {
            if (dimension == null || dimension.isBlank()) {
                continue;
            }
            String key = dimension.trim();
            BiDatasetField field = index.get(key.toLowerCase(Locale.ROOT));
            if (field == null) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_DIMENSION_INVALID,
                        "维度 " + key + " 不在数据集字段内");
            }
            if (field.getFieldKey().equalsIgnoreCase(tenantColumn)) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_DIMENSION_INVALID,
                        "租户列已由服务端自动加入，无需重复配置");
            }
            if (!seen.add(field.getFieldKey().toLowerCase(Locale.ROOT))) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_DIMENSION_INVALID,
                        "维度重复：" + key);
            }
            if (result.size() >= MAX_DIMENSIONS) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_DIMENSION_INVALID,
                        "维度最多 " + MAX_DIMENSIONS + " 个");
            }
            result.add(field.getFieldKey());
        }
        return result;
    }

    /**
     * 归一化度量：必须是数据集字段、聚合必须可二次汇总、不得重复。
     *
     * @param dataset 数据集
     * @param fields 数据集字段
     * @param measures 原始度量
     * @return 归一化后的度量
     */
    private List<PreAggregateMeasure> normalizeMeasures(BiDataset dataset, List<BiDatasetField> fields,
                                                       List<PreAggregateMeasure> measures) {
        List<PreAggregateMeasure> result = new ArrayList<>();
        if (measures == null || measures.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID, "至少配置一个度量");
        }
        String tenantColumn = tenantColumn(dataset);
        Set<String> seen = new HashSet<>();
        Map<String, BiDatasetField> index = indexFields(fields);
        for (PreAggregateMeasure measure : measures) {
            if (measure == null || measure.getField() == null || measure.getField().isBlank()) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID, "度量字段不能为空");
            }
            String key = measure.getField().trim();
            BiDatasetField field = index.get(key.toLowerCase(Locale.ROOT));
            if (field == null) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                        "度量 " + key + " 不在数据集字段内");
            }
            if (field.getFieldKey().equalsIgnoreCase(tenantColumn)) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                        "租户列不能作为度量");
            }
            if (!seen.add(field.getFieldKey().toLowerCase(Locale.ROOT))) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                        "度量重复：" + key);
            }
            if (result.size() >= MAX_MEASURES) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                        "度量最多 " + MAX_MEASURES + " 个");
            }
            AggregateType agg = AggregateType.fromCode(measure.getAgg());
            if (!SUMMABLE.contains(agg)) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                        agg.getCode() + " 无法在汇总结果上二次聚合，请改用 SUM/COUNT/MAX/MIN");
            }
            if (agg == AggregateType.SUM && (field.getFieldType() != DatasetFieldType.MEASURE
                    || !isNumeric(field.getSqlType()))) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                        "SUM 只能用于数值度量字段：" + field.getFieldKey());
            }
            result.add(new PreAggregateMeasure(field.getFieldKey(), agg.getCode()));
        }
        return result;
    }

    /**
     * 构建汇总表列定义（维度在前、度量在后，与刷新 SQL 的列顺序一致）。
     *
     * @param fields 数据集字段
     * @param dimensions 维度
     * @param measures 度量
     * @return 列定义
     */
    private List<AggColumn> buildColumns(List<BiDatasetField> fields, List<String> dimensions,
                                         List<PreAggregateMeasure> measures) {
        Map<String, BiDatasetField> index = indexFields(fields);
        List<AggColumn> columns = new ArrayList<>(dimensions.size() + measures.size());
        for (String dimension : dimensions) {
            BiDatasetField field = index.get(dimension.toLowerCase(Locale.ROOT));
            columns.add(new AggColumn(dimension, field.getSqlType(), null));
        }
        for (PreAggregateMeasure measure : measures) {
            BiDatasetField field = index.get(measure.getField().toLowerCase(Locale.ROOT));
            columns.add(new AggColumn(measure.getField(), field.getSqlType(),
                    AggregateType.fromCode(measure.getAgg())));
        }
        return columns;
    }

    /**
     * 应用刷新方式与调度表达式。
     *
     * @param aggregate 定义
     * @param command 命令
     */
    private void applySchedule(BiPreAggregate aggregate, PreAggregateSaveCommand command) {
        boolean cronMode = MODE_CRON.equalsIgnoreCase(command.getRefreshMode());
        String cron = StringUtils.hasText(command.getCron()) ? command.getCron().trim() : null;
        if (cronMode) {
            if (cron == null) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_CRON_INVALID,
                        "定时刷新必须填写调度表达式");
            }
            if (!CronExpression.isValidExpression(cron)) {
                throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_CRON_INVALID, cron);
            }
        } else if (cron != null && !CronExpression.isValidExpression(cron)) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_CRON_INVALID, cron);
        }
        aggregate.setRefreshMode(cronMode ? MODE_CRON : MODE_MANUAL);
        aggregate.setCron(cron);
    }

    /**
     * 字段索引（键小写）。
     *
     * @param fields 字段
     * @return 索引
     */
    private Map<String, BiDatasetField> indexFields(List<BiDatasetField> fields) {
        Map<String, BiDatasetField> index = new HashMap<>();
        for (BiDatasetField field : fields) {
            if (field.getFieldKey() != null) {
                index.put(field.getFieldKey().toLowerCase(Locale.ROOT), field);
            }
        }
        return index;
    }

    /**
     * 判断 SQL 类型是否数值型。
     *
     * @param sqlType 类型名
     * @return 数值返回 {@code true}
     */
    private boolean isNumeric(String sqlType) {
        String type = sqlType == null ? "" : sqlType.trim().toUpperCase(Locale.ROOT);
        return type.contains("INT") || type.contains("DECIMAL") || type.contains("NUMERIC")
                || type.contains("NUMBER") || type.contains("DOUBLE") || type.contains("FLOAT")
                || type.contains("REAL");
    }

    /**
     * 取数据集租户列（为空时回落默认值）。
     *
     * @param dataset 数据集
     * @return 租户列
     */
    private String tenantColumn(BiDataset dataset) {
        String column = StringUtils.hasText(dataset.getTenantColumn())
                ? dataset.getTenantColumn().trim() : BiSqlGuard.DEFAULT_TENANT_COLUMN;
        return BiPreAggregateNames.requireColumn(column, "租户列");
    }

    /**
     * 安全删除汇总表（表不存在或删除失败只记日志，不阻断主流程）。
     *
     * @param table 表名
     */
    private void dropTableQuietly(String table) {
        if (!StringUtils.hasText(table) || !table.startsWith(BiPreAggregateNames.TABLE_PREFIX)) {
            return;
        }
        try {
            store.dropTable(table);
        } catch (BizException exception) {
            log.warn("BI 汇总表删除失败: table={}, reason={}", table, exception.getMessage());
        }
    }

    /**
     * 加载定义，不存在即报错。
     *
     * @param id 主键
     * @return 定义
     */
    private BiPreAggregate require(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_NOT_FOUND);
        }
        return repository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_NOT_FOUND));
    }

    /**
     * 行级范围数据集不允许建预聚合。
     *
     * @param dataset 数据集
     * @throws BizException 行级范围数据集
     */
    private void requireRowScopeSupported(BiDataset dataset) {
        if (BiScopeRules.isRowScoped(dataset.getScopeType())) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_SCOPE_UNSUPPORTED, dataset.getCode());
        }
    }

    /**
     * 加载数据集，不存在即报错。
     *
     * @param datasetId 数据集主键
     * @return 数据集
     */
    private BiDataset requireDataset(Long datasetId) {
        if (datasetId == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND);
        }
        return datasetRepository.findById(datasetId)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND));
    }

    /**
     * 加载数据源，不存在即报错。
     *
     * @param datasourceId 数据源主键
     * @return 数据源
     */
    private BiDatasource requireDatasource(Long datasourceId) {
        if (datasourceId == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND);
        }
        return datasourceRepository.findById(datasourceId)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND));
    }

    /**
     * 取数据集字段，为空即报错。
     *
     * @param datasetId 数据集主键
     * @return 字段列表
     */
    private List<BiDatasetField> requireFields(Long datasetId) {
        List<BiDatasetField> fields = fieldRepository.listByDatasetId(datasetId);
        if (fields == null || fields.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                    "数据集尚未发现字段，请先在数据集页执行字段发现");
        }
        return fields;
    }

    /**
     * 批量加载数据集（列表页回填编码与名称）。
     *
     * @param aggregates 定义列表
     * @return 数据集主键 → 数据集
     */
    private Map<Long, BiDataset> loadDatasets(List<BiPreAggregate> aggregates) {
        Set<Long> ids = new HashSet<>();
        for (BiPreAggregate aggregate : aggregates) {
            if (aggregate.getDatasetId() != null) {
                ids.add(aggregate.getDatasetId());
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
     * 归一化状态（只接受 0/1）。
     *
     * @param status 状态
     * @return 归一化后的状态
     */
    private int normalizeStatus(Integer status) {
        return status == null || status != 0 ? 1 : 0;
    }

    /**
     * 截断错误信息。
     *
     * @param message 原始信息
     * @return 截断后的信息
     */
    private String truncate(String message) {
        if (message == null) {
            return null;
        }
        return message.length() > MAX_ERROR_LENGTH ? message.substring(0, MAX_ERROR_LENGTH) : message;
    }

    /**
     * 取异常可读信息。
     *
     * @param exception 异常
     * @return 信息
     */
    private String messageOf(RuntimeException exception) {
        String message = exception.getMessage();
        return StringUtils.hasText(message) ? message : exception.getClass().getSimpleName();
    }

    /**
     * MySQL 反引号引用（标识符已校验）。
     *
     * @param identifier 标识符
     * @return 引用后的标识符
     */
    private String quote(String identifier) {
        return '`' + identifier + '`';
    }

    /**
     * 视图装配。
     *
     * @param aggregate 定义
     * @param dataset 数据集（可空）
     * @return 视图
     */
    private PreAggregateView toView(BiPreAggregate aggregate, BiDataset dataset) {
        PreAggregateView view = new PreAggregateView();
        view.setId(aggregate.getId());
        view.setDatasetId(aggregate.getDatasetId());
        view.setDatasetCode(dataset == null ? null : dataset.getCode());
        view.setDatasetName(dataset == null ? null : dataset.getName());
        view.setCode(aggregate.getCode());
        view.setName(aggregate.getName());
        view.setAggTable(aggregate.getAggTable());
        view.setDimensions(aggregate.getDimensions());
        view.setMeasures(aggregate.getMeasures());
        view.setRefreshMode(aggregate.getRefreshMode());
        view.setCron(aggregate.getCron());
        view.setStatus(aggregate.getStatus());
        view.setLastStatus(aggregate.getLastStatus());
        view.setLastRows(aggregate.getLastRows());
        view.setLastCostMs(aggregate.getLastCostMs());
        view.setLastError(aggregate.getLastError());
        view.setLastRefreshAt(aggregate.getLastRefreshAt());
        view.setDescription(aggregate.getDescription());
        view.setUpdateTime(aggregate.getUpdateTime());
        return view;
    }
}
