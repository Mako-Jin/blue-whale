package com.bluewhale.bi.domain.query;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.AggregateType;
import com.bluewhale.bi.domain.model.BiChart;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiQueryColumn;
import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartMeasure;
import com.bluewhale.bi.domain.model.ChartSlot;
import com.bluewhale.bi.domain.model.ChartType;
import com.bluewhale.bi.domain.model.DatasetFieldType;
import com.bluewhale.bi.domain.preagg.BiAggregateSource;
import com.bluewhale.bi.domain.preagg.BiPreAggregateNames;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.bi.domain.sql.BiSqlGuard;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * 图表查询编译器：把「数据集 + 槽位 + 排序 + TOP N + 过滤」翻译成只读聚合 SQL。
 *
 * <p><b>安全边界</b>：字段键必须命中数据集字段白名单，聚合函数、过滤操作符、排序方向
 * 全部来自枚举白名单；标识符按方言引用，值一律 {@code ?} 绑定。编译层不接收任何
 * 前端下发的 SQL 片段，因此图表配置无法成为注入入口。</p>
 *
 * <p><b>租户强制</b>：查询模板固定为
 * {@code SELECT ... FROM (<dataset_sql>) bi_ds WHERE bi_ds.<tenantColumn> = ?}，
 * 租户条件永远排在第一个绑定参数，不依赖前端传入。</p>
 *
 * @author BlueWhale
 */
public final class BiChartQueryCompiler {

    /** 合法标识符（字段键、租户列） */
    private static final Pattern IDENTIFIER = Pattern.compile("^[A-Za-z_][A-Za-z0-9_]{0,63}$");

    /** 数值型过滤值 */
    private static final Pattern NUMERIC = Pattern.compile("^-?\\d+(\\.\\d+)?$");

    /** 派生表别名 */
    private static final String DERIVED_ALIAS = "bi_ds";

    /** MySQL 方言标识 */
    private static final String MYSQL = "MYSQL";

    /** 默认行数上限（图表数据按需取数，不一次拉满 5000 行） */
    private static final int DEFAULT_LIMIT = 500;

    /** TOP N 上限 */
    private static final int MAX_TOP_N = 1000;

    /** 单次过滤条件上限 */
    private static final int MAX_FILTERS = 20;

    /** 单个 IN 条件值上限 */
    private static final int MAX_FILTER_VALUES = 50;

    /** 升序 */
    private static final String ASC = "ASC";

    /** 降序 */
    private static final String DESC = "DESC";

    /** 支持的操作符 */
    private static final Set<String> OPERATORS = Set.of(
            "EQ", "NE", "GT", "GTE", "LT", "LTE", "IN", "NOT_IN", "LIKE", "IS_NULL", "IS_NOT_NULL");

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiChartQueryCompiler() {
    }

    /**
     * 校验图表槽位、过滤与排序是否自洽（保存配置时调用，不连库）。
     *
     * @param type 图表类型
     * @param slot 槽位
     * @param filters 过滤条件（可空）
     * @param fields 数据集字段
     * @throws com.bluewhale.common.core.exception.BizException 配置非法
     */
    public static void validate(ChartType type, ChartSlot slot, List<ChartFilter> filters,
                                List<BiDatasetField> fields) {
        ChartSlot target = slot == null ? new ChartSlot() : slot;
        Map<String, BiDatasetField> index = indexFields(fields);
        List<String> dimensions = normalizeKeys(target.getDimensions());
        List<ChartMeasure> measures = target.getMeasures() == null ? List.of() : target.getMeasures();
        if (dimensions.isEmpty() && measures.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.CHART_SLOT_INVALID, "维度与度量不能同时为空");
        }
        ensureCount(type, dimensions.size(), measures.size());
        requireDistinct(dimensions, measures);
        for (String key : dimensions) {
            requireField(index, key);
        }
        for (ChartMeasure measure : measures) {
            requireMeasure(index, measure);
        }
        validateTopN(target.getTopN());
        validateFilters(filters, index);
        validateSort(target, dimensions, measures);
    }

    /**
     * 编译图表查询。
     *
     * @param dataset 数据集
     * @param dialect SQL 方言（MYSQL / KINGBASE / POSTGRESQL）
     * @param tenantId 当前租户
     * @param fields 数据集字段
     * @param chart 图表定义
     * @param slot 槽位
     * @param filters 过滤条件（可空）
     * @param maxRows 服务端行数上限
     * @return 编译结果（SQL + 绑定参数 + 列元数据）
     * @throws com.bluewhale.common.core.exception.BizException 配置非法
     */
    public static CompiledQuery compile(BiDataset dataset, String dialect, long tenantId, List<BiDatasetField> fields,
                                        BiChart chart, ChartSlot slot, List<ChartFilter> filters, int maxRows) {
        return compile(dataset, dialect, tenantId, fields, chart, slot, filters, maxRows, null);
    }

    /**
     * 编译图表查询（可命中预聚合汇总表）。
     *
     * @param dataset 数据集
     * @param dialect SQL 方言（MYSQL / KINGBASE / POSTGRESQL）
     * @param tenantId 当前租户
     * @param fields 数据集字段
     * @param chart 图表定义
     * @param slot 槽位
     * @param filters 过滤条件（可空）
     * @param maxRows 服务端行数上限
     * @param aggSource 预聚合命中结果（可空；为空表示走数据集原始来源）
     * @return 编译结果（SQL + 绑定参数 + 列元数据）
     * @throws com.bluewhale.common.core.exception.BizException 配置非法
     */
    public static CompiledQuery compile(BiDataset dataset, String dialect, long tenantId, List<BiDatasetField> fields,
                                        BiChart chart, ChartSlot slot, List<ChartFilter> filters, int maxRows,
                                        BiAggregateSource aggSource) {
        return compile(dataset, dialect, tenantId, fields, chart, slot, filters, maxRows, aggSource,
                BiScopeFilter.none());
    }

    /**
     * 编译图表查询（追加行级范围条件）。
     *
     * <p>绑定顺序固定为「租户参数 → 范围参数 → 图表过滤参数」：范围参数由
     * {@link BiScopeFilter} 自行追加，图表过滤参数紧随其后，任何一处插入条件都必须
     * 保持这个顺序，否则参数会错位。</p>
     *
     * @param dataset 数据集
     * @param dialect SQL 方言（MYSQL / KINGBASE / POSTGRESQL）
     * @param tenantId 当前租户
     * @param fields 数据集字段
     * @param chart 图表定义
     * @param slot 槽位
     * @param filters 过滤条件（可空）
     * @param maxRows 服务端行数上限
     * @param aggSource 预聚合命中结果（可空；为空表示走数据集原始来源）
     * @param scope 行级范围条件（恒非空；无行级范围传 {@link BiScopeFilter#none()}）
     * @return 编译结果（SQL + 绑定参数 + 列元数据）
     * @throws com.bluewhale.common.core.exception.BizException 配置非法
     */
    public static CompiledQuery compile(BiDataset dataset, String dialect, long tenantId, List<BiDatasetField> fields,
                                        BiChart chart, ChartSlot slot, List<ChartFilter> filters, int maxRows,
                                        BiAggregateSource aggSource, BiScopeFilter scope) {
        ChartType type = ChartType.fromCode(chart.getChartType());
        ChartSlot target = slot == null ? new ChartSlot() : slot;
        validate(type, target, filters, fields);
        Map<String, BiDatasetField> index = indexFields(fields);
        List<BiDatasetField> dimensions = resolveFields(index, normalizeKeys(target.getDimensions()));
        List<BiDatasetField> measures = resolveMeasures(index, target.getMeasures());
        List<AggregateType> aggregates = resolveAggregates(measures, target.getMeasures());
        CompiledQuery compiled = new CompiledQuery();
        compiled.setLimit(resolveLimit(target.getTopN(), maxRows));
        compiled.setColumns(buildColumns(dimensions, measures, aggregates));
        List<Object> scopeParams = new ArrayList<>();
        compiled.setSql(buildSql(dataset, target, dimensions, measures,
                sqlAggregates(aggregates, measures, aggSource), filters, compiled.getLimit(), dialect,
                aggSource, scope, scopeParams));
        compiled.getParams().add(tenantId);
        compiled.getParams().addAll(scopeParams);
        appendFilterParams(compiled.getParams(), filters);
        return compiled;
    }

    /**
     * 计算度量的生效聚合（未指定时回落字段默认聚合）。
     *
     * <p>保存校验、查询编译与预聚合命中判定共用这一处口径，避免三处各写一份
     * 「默认聚合是什么」而出现「预聚合按 SUM 存、图表按 COUNT 查」的静默偏差。</p>
     *
     * @param measure 度量槽位
     * @param field 字段
     * @return 聚合类型
     */
    public static AggregateType effectiveAggregate(ChartMeasure measure, BiDatasetField field) {
        return AggregateType.fromCode(resolveAggCode(measure, field));
    }

    /**
     * 构建字段索引（键大小写不敏感）。
     *
     * @param fields 数据集字段
     * @return 字段键 → 字段
     */
    private static Map<String, BiDatasetField> indexFields(List<BiDatasetField> fields) {
        Map<String, BiDatasetField> index = new HashMap<>();
        if (fields == null) {
            return index;
        }
        for (BiDatasetField field : fields) {
            if (field.getFieldKey() != null) {
                index.put(field.getFieldKey().toLowerCase(Locale.ROOT), field);
            }
        }
        return index;
    }

    /**
     * 归一化维度键列表（去空、去首尾空白）。
     *
     * @param keys 原始键列表
     * @return 归一化后的键列表
     */
    private static List<String> normalizeKeys(List<String> keys) {
        List<String> result = new ArrayList<>();
        if (keys == null) {
            return result;
        }
        for (String key : keys) {
            if (key != null && !key.isBlank()) {
                result.add(key.trim());
            }
        }
        return result;
    }

    /**
     * 校验维度/度量数量是否符合图表类型。
     *
     * @param type 图表类型
     * @param dimensionCount 维度数
     * @param measureCount 度量数
     * @throws com.bluewhale.common.core.exception.BizException 数量越界
     */
    private static void ensureCount(ChartType type, int dimensionCount, int measureCount) {
        if (dimensionCount < type.getMinDimensions() || dimensionCount > type.getMaxDimensions()) {
            throw BiErrorCode.exception(BiErrorCode.CHART_SLOT_INVALID,
                    type.getCode() + " 需要 " + type.getMinDimensions() + "-"
                            + type.getMaxDimensions() + " 个维度，当前 " + dimensionCount);
        }
        if (measureCount < type.getMinMeasures() || measureCount > type.getMaxMeasures()) {
            throw BiErrorCode.exception(BiErrorCode.CHART_SLOT_INVALID,
                    type.getCode() + " 需要 " + type.getMinMeasures() + "-"
                            + type.getMaxMeasures() + " 个度量，当前 " + measureCount);
        }
    }

    /**
     * 校验维度不重复、度量不重复。
     *
     * @param dimensions 维度键
     * @param measures 度量槽位
     * @throws com.bluewhale.common.core.exception.BizException 存在重复
     */
    private static void requireDistinct(List<String> dimensions, List<ChartMeasure> measures) {
        Set<String> seen = new HashSet<>();
        for (String key : dimensions) {
            if (!seen.add(key.toLowerCase(Locale.ROOT))) {
                throw BiErrorCode.exception(BiErrorCode.CHART_SLOT_INVALID, "维度字段重复：" + key);
            }
        }
        Set<String> measureKeys = new HashSet<>();
        for (ChartMeasure measure : measures) {
            String field = measure.getField() == null ? "" : measure.getField().trim();
            if (!measureKeys.add(field.toLowerCase(Locale.ROOT))) {
                throw BiErrorCode.exception(BiErrorCode.CHART_SLOT_INVALID, "度量字段重复：" + field);
            }
        }
    }

    /**
     * 按字段键取字段。
     *
     * @param index 字段索引
     * @param key 字段键
     * @return 字段
     * @throws com.bluewhale.common.core.exception.BizException 字段不存在
     */
    private static BiDatasetField requireField(Map<String, BiDatasetField> index, String key) {
        BiDatasetField field = key == null ? null : index.get(key.trim().toLowerCase(Locale.ROOT));
        if (field == null) {
            throw BiErrorCode.exception(BiErrorCode.CHART_FIELD_NOT_FOUND, "字段 " + key + " 不在数据集内");
        }
        return field;
    }

    /**
     * 校验单个度量槽位。
     *
     * @param index 字段索引
     * @param measure 度量槽位
     * @throws com.bluewhale.common.core.exception.BizException 字段不存在或聚合非法
     */
    private static void requireMeasure(Map<String, BiDatasetField> index, ChartMeasure measure) {
        if (measure == null) {
            throw BiErrorCode.exception(BiErrorCode.CHART_SLOT_INVALID, "度量槽位不能为空");
        }
        BiDatasetField field = requireField(index, measure.getField());
        AggregateType agg = AggregateType.fromCode(resolveAggCode(measure, field));
        if (agg.requiresNumericField() && field.getFieldType() != DatasetFieldType.MEASURE) {
            throw BiErrorCode.exception(BiErrorCode.CHART_AGG_UNSUPPORTED,
                    agg.getCode() + " 只能用于数值字段：" + field.getFieldKey());
        }
    }

    /**
     * 解析度量的聚合编码（未指定时回落字段默认聚合）。
     *
     * @param measure 度量槽位
     * @param field 字段
     * @return 聚合编码
     */
    private static String resolveAggCode(ChartMeasure measure, BiDatasetField field) {
        if (measure.getAgg() != null && !measure.getAgg().isBlank()) {
            return measure.getAgg();
        }
        if (field.getAggDefault() != null && !field.getAggDefault().isBlank()) {
            return field.getAggDefault();
        }
        return field.getFieldType() == DatasetFieldType.MEASURE
                ? AggregateType.SUM.getCode() : AggregateType.COUNT.getCode();
    }

    /**
     * 校验 TOP N 取值范围。
     *
     * @param topN TOP N
     * @throws com.bluewhale.common.core.exception.BizException 越界
     */
    private static void validateTopN(Integer topN) {
        if (topN != null && (topN < 1 || topN > MAX_TOP_N)) {
            throw BiErrorCode.exception(BiErrorCode.CHART_TOP_N_INVALID);
        }
    }

    /**
     * 校验过滤条件。
     *
     * @param filters 过滤条件
     * @param index 字段索引
     * @throws com.bluewhale.common.core.exception.BizException 条件非法
     */
    private static void validateFilters(List<ChartFilter> filters, Map<String, BiDatasetField> index) {
        if (filters == null || filters.isEmpty()) {
            return;
        }
        if (filters.size() > MAX_FILTERS) {
            throw BiErrorCode.exception(BiErrorCode.CHART_FILTER_INVALID, "过滤条件最多 " + MAX_FILTERS + " 条");
        }
        for (ChartFilter filter : filters) {
            validateFilter(filter, index);
        }
    }

    /**
     * 校验单条过滤条件。
     *
     * @param filter 过滤条件
     * @param index 字段索引
     * @throws com.bluewhale.common.core.exception.BizException 条件非法
     */
    private static void validateFilter(ChartFilter filter, Map<String, BiDatasetField> index) {
        if (filter == null) {
            throw BiErrorCode.exception(BiErrorCode.CHART_FILTER_INVALID, "过滤条件不能为空");
        }
        requireField(index, filter.getField());
        String op = normalizeOperator(filter.getOp());
        int valueCount = filter.getValues() == null ? 0 : filter.getValues().size();
        if (isMultiValue(op) && (valueCount < 1 || valueCount > MAX_FILTER_VALUES)) {
            throw BiErrorCode.exception(BiErrorCode.CHART_FILTER_INVALID,
                    op + " 需要 1-" + MAX_FILTER_VALUES + " 个值");
        }
        if (!isMultiValue(op) && !isNullCheck(op) && valueCount != 1) {
            throw BiErrorCode.exception(BiErrorCode.CHART_FILTER_INVALID, op + " 需要且仅需 1 个值");
        }
    }

    /**
     * 判断操作符是否支持多值。
     *
     * @param op 归一化操作符
     * @return IN / NOT_IN 返回 {@code true}
     */
    private static boolean isMultiValue(String op) {
        return "IN".equals(op) || "NOT_IN".equals(op);
    }

    /**
     * 判断操作符是否为空值判断。
     *
     * @param op 归一化操作符
     * @return IS_NULL / IS_NOT_NULL 返回 {@code true}
     */
    private static boolean isNullCheck(String op) {
        return "IS_NULL".equals(op) || "IS_NOT_NULL".equals(op);
    }

    /**
     * 校验排序字段属于已选槽位。
     *
     * @param slot 槽位
     * @param dimensions 维度键
     * @param measures 度量槽位
     * @throws com.bluewhale.common.core.exception.BizException 排序字段非法
     */
    private static void validateSort(ChartSlot slot, List<String> dimensions, List<ChartMeasure> measures) {
        if (slot.getSortField() == null || slot.getSortField().isBlank()) {
            validateSortOrder(slot.getSortOrder());
            return;
        }
        String target = slot.getSortField().trim().toLowerCase(Locale.ROOT);
        boolean matched = dimensions.stream().anyMatch(key -> key.toLowerCase(Locale.ROOT).equals(target));
        if (!matched) {
            matched = measures.stream().anyMatch(measure -> measure.getField() != null
                    && measure.getField().trim().toLowerCase(Locale.ROOT).equals(target));
        }
        if (!matched) {
            throw BiErrorCode.exception(BiErrorCode.CHART_SORT_INVALID);
        }
        validateSortOrder(slot.getSortOrder());
    }

    /**
     * 校验排序方向。
     *
     * @param order 排序方向（可空）
     * @throws com.bluewhale.common.core.exception.BizException 方向非法
     */
    private static void validateSortOrder(String order) {
        if (order == null || order.isBlank()) {
            return;
        }
        String normalized = order.trim().toUpperCase(Locale.ROOT);
        if (!ASC.equals(normalized) && !DESC.equals(normalized)) {
            throw BiErrorCode.exception(BiErrorCode.CHART_SORT_INVALID, "排序方向只能是 ASC 或 DESC");
        }
    }

    /**
     * 按字段键列表解析字段。
     *
     * @param index 字段索引
     * @param keys 字段键
     * @return 字段列表
     */
    private static List<BiDatasetField> resolveFields(Map<String, BiDatasetField> index, List<String> keys) {
        List<BiDatasetField> fields = new ArrayList<>(keys.size());
        for (String key : keys) {
            fields.add(requireField(index, key));
        }
        return fields;
    }

    /**
     * 按度量槽位解析字段。
     *
     * @param index 字段索引
     * @param measures 度量槽位
     * @return 字段列表
     */
    private static List<BiDatasetField> resolveMeasures(Map<String, BiDatasetField> index,
                                                        List<ChartMeasure> measures) {
        List<BiDatasetField> fields = new ArrayList<>();
        if (measures == null) {
            return fields;
        }
        for (ChartMeasure measure : measures) {
            fields.add(requireField(index, measure.getField()));
        }
        return fields;
    }

    /**
     * 解析每个度量的聚合类型。
     *
     * @param fields 度量字段
     * @param measures 度量槽位
     * @return 聚合类型列表
     */
    private static List<AggregateType> resolveAggregates(List<BiDatasetField> fields, List<ChartMeasure> measures) {
        List<AggregateType> aggregates = new ArrayList<>(fields.size());
        for (int index = 0; index < fields.size(); index++) {
            aggregates.add(AggregateType.fromCode(resolveAggCode(measures.get(index), fields.get(index))));
        }
        return aggregates;
    }

    /**
     * 计算实际下推到 SQL 的聚合：命中预聚合时用量化后的二次聚合替换。
     *
     * <p>结果列元数据仍展示图表配置的聚合（例如 COUNT），只有 SQL 改成
     * {@code SUM(计数列)}；否则前端看到的列名会与配置不一致。</p>
     *
     * @param aggregates 图表配置的聚合
     * @param measures 度量字段
     * @param aggSource 预聚合命中结果（可空）
     * @return 实际下推的聚合
     */
    private static List<AggregateType> sqlAggregates(List<AggregateType> aggregates,
                                                     List<BiDatasetField> measures,
                                                     BiAggregateSource aggSource) {
        if (aggSource == null || aggSource.measureAggs() == null) {
            return aggregates;
        }
        List<AggregateType> result = new ArrayList<>(aggregates.size());
        for (int index = 0; index < aggregates.size(); index++) {
            String key = measures.get(index).getFieldKey();
            AggregateType overridden = key == null ? null
                    : aggSource.measureAggs().get(key.trim().toLowerCase(Locale.ROOT));
            result.add(overridden == null ? aggregates.get(index) : overridden);
        }
        return result;
    }

    /**
     * 计算本次查询行数上限。
     *
     * @param topN TOP N（可空）
     * @param maxRows 服务端行数上限
     * @return 实际行数上限
     */
    private static int resolveLimit(Integer topN, int maxRows) {
        int ceiling = Math.max(1, maxRows);
        int requested = topN == null ? DEFAULT_LIMIT : topN;
        return Math.min(requested, ceiling);
    }

    /**
     * 构建结果列元数据。
     *
     * @param dimensions 维度字段
     * @param measures 度量字段
     * @param aggregates 聚合类型
     * @return 列元数据
     */
    private static List<BiQueryColumn> buildColumns(List<BiDatasetField> dimensions, List<BiDatasetField> measures,
                                                    List<AggregateType> aggregates) {
        List<BiQueryColumn> columns = new ArrayList<>();
        for (int index = 0; index < dimensions.size(); index++) {
            BiDatasetField field = dimensions.get(index);
            columns.add(column("dim_" + index, labelOf(field), field, null));
        }
        for (int index = 0; index < measures.size(); index++) {
            BiDatasetField field = measures.get(index);
            AggregateType agg = aggregates.get(index);
            columns.add(column("measure_" + index, labelOf(field) + "（" + agg.getCode() + "）", field, agg));
        }
        return columns;
    }

    /**
     * 构建单个结果列。
     *
     * @param key 列键
     * @param label 列显示名
     * @param field 数据集字段
     * @param agg 聚合类型（维度列为空）
     * @return 列元数据
     */
    private static BiQueryColumn column(String key, String label, BiDatasetField field, AggregateType agg) {
        BiQueryColumn column = new BiQueryColumn();
        column.setKey(key);
        column.setLabel(label);
        column.setType(field.getSqlType());
        column.setField(field.getFieldKey());
        column.setRole(field.getFieldType() == null
                ? DatasetFieldType.DIMENSION.name() : field.getFieldType().name());
        column.setAgg(agg == null ? null : agg.getCode());
        column.setFormat(field.getFormat());
        return column;
    }

    /**
     * 取字段展示名（无显示名时回落字段键）。
     *
     * @param field 字段
     * @return 展示名
     */
    private static String labelOf(BiDatasetField field) {
        return field.getFieldLabel() == null || field.getFieldLabel().isBlank()
                ? field.getFieldKey() : field.getFieldLabel();
    }

    /**
     * 构建完整 SQL（租户条件 → 行级范围 → 图表过滤）。
     *
     * @param dataset 数据集
     * @param slot 槽位
     * @param dimensions 维度字段
     * @param measures 度量字段
     * @param aggregates 聚合类型
     * @param filters 过滤条件
     * @param limit 行数上限
     * @param dialect SQL 方言
     * @param aggSource 预聚合命中结果（可空）
     * @param scope 行级范围条件
     * @param scopeParams 范围绑定参数（输出）
     * @return SQL
     */
    private static String buildSql(BiDataset dataset, ChartSlot slot, List<BiDatasetField> dimensions,
                                   List<BiDatasetField> measures, List<AggregateType> aggregates,
                                   List<ChartFilter> filters, int limit, String dialect,
                                   BiAggregateSource aggSource, BiScopeFilter scope, List<Object> scopeParams) {
        StringBuilder sql = new StringBuilder("SELECT ");
        appendSelect(sql, dimensions, measures, aggregates, dialect);
        sql.append(" FROM (\n").append(sourceSql(dataset, aggSource))
                .append("\n) ").append(DERIVED_ALIAS)
                .append(" WHERE ").append(DERIVED_ALIAS).append('.')
                .append(quote(tenantColumn(dataset), dialect)).append(" = ?");
        scope.append(sql, scopeParams, dialect);
        appendFilters(sql, filters, dialect);
        appendGroupBy(sql, dimensions, dialect);
        appendOrderBy(sql, slot, dimensions, measures, dialect);
        sql.append(" LIMIT ").append(limit);
        return sql.toString();
    }

    /**
     * 追加 SELECT 列表。
     *
     * @param sql SQL 构建器
     * @param dimensions 维度字段
     * @param measures 度量字段
     * @param aggregates 聚合类型
     * @param dialect SQL 方言
     */
    private static void appendSelect(StringBuilder sql, List<BiDatasetField> dimensions,
                                     List<BiDatasetField> measures, List<AggregateType> aggregates, String dialect) {
        boolean first = true;
        for (int index = 0; index < dimensions.size(); index++) {
            if (!first) {
                sql.append(", ");
            }
            sql.append(columnRef(dimensions.get(index).getFieldKey(), dialect))
                    .append(" AS ").append(quote("dim_" + index, dialect));
            first = false;
        }
        for (int index = 0; index < measures.size(); index++) {
            if (!first) {
                sql.append(", ");
            }
            sql.append(aggregateExpr(aggregates.get(index), measures.get(index).getFieldKey(), dialect))
                    .append(" AS ").append(quote("measure_" + index, dialect));
            first = false;
        }
    }

    /**
     * 构建聚合表达式（函数名来自枚举，字段已白名单校验）。
     *
     * @param agg 聚合类型
     * @param fieldKey 字段键
     * @param dialect SQL 方言
     * @return 聚合表达式
     */
    private static String aggregateExpr(AggregateType agg, String fieldKey, String dialect) {
        String ref = columnRef(fieldKey, dialect);
        if (agg == AggregateType.COUNT_DISTINCT) {
            return "COUNT(DISTINCT " + ref + ")";
        }
        return agg.getCode() + "(" + ref + ")";
    }

    /**
     * 追加 WHERE 中的过滤条件。
     *
     * @param sql SQL 构建器
     * @param filters 过滤条件
     * @param dialect SQL 方言
     */
    private static void appendFilters(StringBuilder sql, List<ChartFilter> filters, String dialect) {
        if (filters == null) {
            return;
        }
        for (ChartFilter filter : filters) {
            appendFilter(sql, filter, dialect);
        }
    }

    /**
     * 追加单条过滤条件（值用 ? 占位）。
     *
     * @param sql SQL 构建器
     * @param filter 过滤条件
     * @param dialect SQL 方言
     */
    private static void appendFilter(StringBuilder sql, ChartFilter filter, String dialect) {
        String op = normalizeOperator(filter.getOp());
        String ref = columnRef(filter.getField().trim(), dialect);
        if ("IS_NULL".equals(op)) {
            sql.append(" AND ").append(ref).append(" IS NULL");
            return;
        }
        if ("IS_NOT_NULL".equals(op)) {
            sql.append(" AND ").append(ref).append(" IS NOT NULL");
            return;
        }
        if ("IN".equals(op) || "NOT_IN".equals(op)) {
            sql.append(" AND ").append(ref).append(" IN (");
            for (int index = 0; index < filter.getValues().size(); index++) {
                sql.append(index == 0 ? "?" : ", ?");
            }
            sql.append(')');
            return;
        }
        sql.append(" AND ").append(ref).append(' ').append(operatorSql(op)).append(" ?");
    }

    /**
     * 按过滤条件顺序追加绑定参数（租户参数已在最前）。
     *
     * @param params 参数列表
     * @param filters 过滤条件
     */
    private static void appendFilterParams(List<Object> params, List<ChartFilter> filters) {
        if (filters == null) {
            return;
        }
        for (ChartFilter filter : filters) {
            String op = normalizeOperator(filter.getOp());
            if ("IS_NULL".equals(op) || "IS_NOT_NULL".equals(op)) {
                continue;
            }
            for (String value : filter.getValues()) {
                params.add(toParam(value));
            }
        }
    }

    /**
     * 追加 GROUP BY。
     *
     * @param sql SQL 构建器
     * @param dimensions 维度字段
     * @param dialect SQL 方言
     */
    private static void appendGroupBy(StringBuilder sql, List<BiDatasetField> dimensions, String dialect) {
        if (dimensions.isEmpty()) {
            return;
        }
        sql.append(" GROUP BY ");
        for (int index = 0; index < dimensions.size(); index++) {
            if (index > 0) {
                sql.append(", ");
            }
            sql.append(columnRef(dimensions.get(index).getFieldKey(), dialect));
        }
    }

    /**
     * 追加 ORDER BY。
     *
     * @param sql SQL 构建器
     * @param slot 槽位
     * @param dimensions 维度字段
     * @param measures 度量字段
     * @param dialect SQL 方言
     */
    private static void appendOrderBy(StringBuilder sql, ChartSlot slot, List<BiDatasetField> dimensions,
                                      List<BiDatasetField> measures, String dialect) {
        String alias = null;
        String order = null;
        if (slot.getSortField() != null && !slot.getSortField().isBlank()) {
            String target = slot.getSortField().trim();
            alias = findAlias(target, dimensions, measures);
            order = slot.getSortOrder() == null || slot.getSortOrder().isBlank()
                    ? defaultOrder(target, dimensions, measures) : slot.getSortOrder().trim().toUpperCase(Locale.ROOT);
        } else if (slot.getTopN() != null && !measures.isEmpty()) {
            alias = "measure_0";
            order = DESC;
        } else if (!dimensions.isEmpty() && dimensions.get(0).getFieldType() == DatasetFieldType.TIME) {
            alias = "dim_0";
            order = ASC;
        }
        if (alias != null) {
            sql.append(" ORDER BY ").append(quote(alias, dialect)).append(' ').append(order);
        }
    }

    /**
     * 查找排序字段对应的输出别名。
     *
     * @param target 排序字段
     * @param dimensions 维度字段
     * @param measures 度量字段
     * @return 输出别名
     * @throws com.bluewhale.common.core.exception.BizException 字段不在槽位内
     */
    private static String findAlias(String target, List<BiDatasetField> dimensions, List<BiDatasetField> measures) {
        for (int index = 0; index < dimensions.size(); index++) {
            if (dimensions.get(index).getFieldKey().equalsIgnoreCase(target)) {
                return "dim_" + index;
            }
        }
        for (int index = 0; index < measures.size(); index++) {
            if (measures.get(index).getFieldKey().equalsIgnoreCase(target)) {
                return "measure_" + index;
            }
        }
        throw BiErrorCode.exception(BiErrorCode.CHART_SORT_INVALID);
    }

    /**
     * 按字段角色给出默认排序方向。
     *
     * @param target 排序字段
     * @param dimensions 维度字段
     * @param measures 度量字段
     * @return ASC 或 DESC
     */
    private static String defaultOrder(String target, List<BiDatasetField> dimensions, List<BiDatasetField> measures) {
        for (BiDatasetField field : dimensions) {
            if (field.getFieldKey().equalsIgnoreCase(target)) {
                return ASC;
            }
        }
        for (BiDatasetField field : measures) {
            if (field.getFieldKey().equalsIgnoreCase(target)) {
                return DESC;
            }
        }
        return ASC;
    }

    /**
     * 归一化过滤操作符。
     *
     * @param op 原始操作符
     * @return 大写操作符
     * @throws com.bluewhale.common.core.exception.BizException 不支持的的操作符
     */
    private static String normalizeOperator(String op) {
        String normalized = op == null ? "" : op.trim().toUpperCase(Locale.ROOT);
        if (!OPERATORS.contains(normalized)) {
            throw BiErrorCode.exception(BiErrorCode.CHART_FILTER_INVALID, "不支持的过滤操作符：" + op);
        }
        return normalized;
    }

    /**
     * 操作符转 SQL 片段。
     *
     * @param op 归一化操作符
     * @return SQL 操作符
     */
    private static String operatorSql(String op) {
        switch (op) {
            case "EQ":
                return "=";
            case "NE":
                return "<>";
            case "GT":
                return ">";
            case "GTE":
                return ">=";
            case "LT":
                return "<";
            case "LTE":
                return "<=";
            default:
                return "LIKE";
        }
    }

    /**
     * 过滤值转绑定参数（数字转 BigDecimal、布尔转 Boolean，其余保留字符串）。
     *
     * @param value 原始值
     * @return 绑定参数
     */
    private static Object toParam(String value) {
        if (value == null) {
            return null;
        }
        if (NUMERIC.matcher(value).matches()) {
            return new BigDecimal(value);
        }
        if ("true".equalsIgnoreCase(value) || "false".equalsIgnoreCase(value)) {
            return Boolean.valueOf(value);
        }
        return value;
    }

    /**
     * 解析派生表来源 SQL：抽取数据集读自有宽表，直连数据集读数据集 SQL。
     *
     * <p>{@code EXTRACT} 数据集只有宽表在 BI 自有库，业务库 SQL 仅用于抽取任务；若这里仍
     * 用 {@code sql_text} 会绕过抽取延迟直接打业务库，造成口径与性能双错。</p>
     *
     * @param dataset 数据集
     * @param aggSource 预聚合命中结果（可空）
     * @return 派生表来源 SQL
     */
    private static String sourceSql(BiDataset dataset, BiAggregateSource aggSource) {
        if (aggSource != null) {
            return "SELECT * FROM " + quote(BiPreAggregateNames.requireTable(aggSource.table()), MYSQL);
        }
        return BiQuerySources.source(dataset);
    }

    /**
     * 取数据集租户列（为空时回落默认值）。
     *
     * @param dataset 数据集
     * @return 租户列
     * @throws com.bluewhale.common.core.exception.BizException 租户列非法
     */
    private static String tenantColumn(BiDataset dataset) {
        String column = dataset.getTenantColumn() == null || dataset.getTenantColumn().isBlank()
                ? BiSqlGuard.DEFAULT_TENANT_COLUMN : dataset.getTenantColumn().trim();
        if (!IDENTIFIER.matcher(column).matches()) {
            throw BiErrorCode.exception(BiErrorCode.DATASET_TENANT_COLUMN_INVALID, column);
        }
        return column;
    }

    /**
     * 构建派生表列引用。
     *
     * @param fieldKey 字段键
     * @param dialect SQL 方言
     * @return 列引用
     * @throws com.bluewhale.common.core.exception.BizException 字段键非法
     */
    private static String columnRef(String fieldKey, String dialect) {
        if (fieldKey == null || !IDENTIFIER.matcher(fieldKey).matches()) {
            throw BiErrorCode.exception(BiErrorCode.CHART_FIELD_NOT_FOUND, "字段键非法：" + fieldKey);
        }
        return DERIVED_ALIAS + '.' + quote(fieldKey, dialect);
    }

    /**
     * 按方言引用标识符。
     *
     * @param identifier 标识符（已通过白名单校验）
     * @param dialect SQL 方言
     * @return 引用后的标识符
     */
    private static String quote(String identifier, String dialect) {
        if (MYSQL.equalsIgnoreCase(dialect)) {
            return '`' + identifier + '`';
        }
        return '"' + identifier + '"';
    }
}
