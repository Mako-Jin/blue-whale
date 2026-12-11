package com.bluewhale.bi.domain.preagg;

import com.bluewhale.bi.domain.model.AggregateType;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiPreAggregate;
import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartMeasure;
import com.bluewhale.bi.domain.model.ChartSlot;
import com.bluewhale.bi.domain.model.PreAggregateMeasure;
import com.bluewhale.bi.domain.query.BiChartQueryCompiler;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * 预聚合命中判定：判断一次图表查询能否改读汇总表。
 *
 * <p><b>命中条件</b>（缺一不可，宁可回落明细也不能算错）：</p>
 * <ol>
 *   <li>预聚合已启用且汇总表已建；</li>
 *   <li>图表维度全部包含在预聚合维度内（预聚合维度可以更细，但不能更粗）；</li>
 *   <li>图表度量全部包含在预聚合度量内，且聚合方式一致；</li>
 *   <li>图表过滤字段全部是预聚合维度（过滤度量字段无法在汇总表上求值）。</li>
 * </ol>
 *
 * <p><b>二次聚合</b>：汇总表里 {@code COUNT} 存的是计数，图表再 COUNT 会得到「行数」
 * 而不是「总条数」，因此命中后 COUNT 一律改写为 SUM；MAX/MIN 幂等，SUM 直接相加。</p>
 *
 * @author BlueWhale
 */
public final class BiPreAggregateMatcher {

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiPreAggregateMatcher() {
    }

    /**
     * 判断能否命中预聚合。
     *
     * @param definition 预聚合定义（可空）
     * @param slot 图表槽位
     * @param filters 图表过滤条件（可空）
     * @param fields 数据集字段
     * @return 命中时返回汇总表与二次聚合映射；否则空
     */
    public static Optional<BiAggregateSource> match(BiPreAggregate definition, ChartSlot slot,
                                                    List<ChartFilter> filters, List<BiDatasetField> fields) {
        if (definition == null || !definition.isEnabled() || definition.getAggTable() == null
                || definition.getAggTable().isBlank()) {
            return Optional.empty();
        }
        ChartSlot target = slot == null ? new ChartSlot() : slot;
        Set<String> dimensions = keysOf(definition.getDimensions());
        Map<String, AggregateType> measures = measuresOf(definition.getMeasures());
        if (dimensions.isEmpty() || measures.isEmpty()) {
            return Optional.empty();
        }
        if (!coversDimensions(target.getDimensions(), dimensions)) {
            return Optional.empty();
        }
        Map<String, AggregateType> rewrite = rewriteOf(target.getMeasures(), measures, fields);
        if (rewrite == null) {
            return Optional.empty();
        }
        if (!filtersOnDimensions(filters, dimensions)) {
            return Optional.empty();
        }
        return Optional.of(new BiAggregateSource(BiPreAggregateNames.requireTable(definition.getAggTable()),
                rewrite));
    }

    /**
     * 判断预聚合维度是否覆盖图表维度（允许更细粒度）。
     *
     * @param chartDimensions 图表维度
     * @param aggregates 预聚合维度集合（小写）
     * @return 覆盖返回 {@code true}
     */
    private static boolean coversDimensions(List<String> chartDimensions, Set<String> aggregates) {
        if (chartDimensions == null) {
            return true;
        }
        for (String dimension : chartDimensions) {
            if (dimension == null || dimension.isBlank()) {
                continue;
            }
            if (!aggregates.contains(lower(dimension))) {
                return false;
            }
        }
        return true;
    }

    /**
     * 计算度量的二次聚合映射。
     *
     * @param chartMeasures 图表度量
     * @param aggregates 预聚合度量（小写 → 聚合）
     * @param fields 数据集字段（用于解析默认聚合）
     * @return 映射；不可命中时返回 {@code null}
     */
    private static Map<String, AggregateType> rewriteOf(List<ChartMeasure> chartMeasures,
                                                        Map<String, AggregateType> aggregates,
                                                        List<BiDatasetField> fields) {
        Map<String, AggregateType> rewrite = new HashMap<>();
        if (chartMeasures == null || chartMeasures.isEmpty()) {
            return rewrite;
        }
        for (ChartMeasure measure : chartMeasures) {
            String key = measure == null ? null : lower(measure.getField());
            if (key == null) {
                return null;
            }
            AggregateType stored = aggregates.get(key);
            if (stored == null) {
                return null;
            }
            BiDatasetField field = fieldOf(fields, key);
            if (field == null) {
                return null;
            }
            AggregateType requested = BiChartQueryCompiler.effectiveAggregate(measure, field);
            if (requested != stored) {
                return null;
            }
            AggregateType second = secondAggregate(stored);
            if (second == null) {
                return null;
            }
            rewrite.put(key, second);
        }
        return rewrite;
    }

    /**
     * 判定预计算聚合能否二次汇总。
     *
     * @param stored 预计算聚合
     * @return 二次聚合方式；不可汇总返回 {@code null}
     */
    static AggregateType secondAggregate(AggregateType stored) {
        if (stored == AggregateType.SUM) {
            return AggregateType.SUM;
        }
        if (stored == AggregateType.COUNT) {
            return AggregateType.SUM;
        }
        if (stored == AggregateType.MAX) {
            return AggregateType.MAX;
        }
        if (stored == AggregateType.MIN) {
            return AggregateType.MIN;
        }
        return null;
    }

    /**
     * 判断过滤字段是否全部落在预聚合维度内。
     *
     * @param filters 过滤条件
     * @param dimensions 预聚合维度集合（小写）
     * @return 全部可下推返回 {@code true}
     */
    private static boolean filtersOnDimensions(List<ChartFilter> filters, Set<String> dimensions) {
        if (filters == null || filters.isEmpty()) {
            return true;
        }
        for (ChartFilter filter : filters) {
            if (filter == null || filter.getField() == null || filter.getField().isBlank()) {
                return false;
            }
            if (!dimensions.contains(lower(filter.getField()))) {
                return false;
            }
        }
        return true;
    }

    /**
     * 预聚合维度归一化为小写集合。
     *
     * @param dimensions 维度列表
     * @return 小写集合
     */
    private static Set<String> keysOf(List<String> dimensions) {
        Set<String> keys = new HashSet<>();
        if (dimensions == null) {
            return keys;
        }
        for (String dimension : dimensions) {
            if (dimension != null && !dimension.isBlank()) {
                keys.add(lower(dimension));
            }
        }
        return keys;
    }

    /**
     * 预聚合度量归一化为「字段键（小写）→ 聚合」。
     *
     * @param measures 度量列表
     * @return 映射
     */
    private static Map<String, AggregateType> measuresOf(List<PreAggregateMeasure> measures) {
        Map<String, AggregateType> result = new HashMap<>();
        if (measures == null) {
            return result;
        }
        for (PreAggregateMeasure measure : measures) {
            if (measure == null || measure.getField() == null || measure.getField().isBlank()) {
                continue;
            }
            result.put(lower(measure.getField()), AggregateType.fromCode(measure.getAgg()));
        }
        return result;
    }

    /**
     * 按字段键取字段。
     *
     * @param fields 字段列表
     * @param key 字段键（小写）
     * @return 字段；不存在返回 {@code null}
     */
    private static BiDatasetField fieldOf(List<BiDatasetField> fields, String key) {
        if (fields == null) {
            return null;
        }
        for (BiDatasetField field : fields) {
            if (field.getFieldKey() != null && lower(field.getFieldKey()).equals(key)) {
                return field;
            }
        }
        return null;
    }

    /**
     * 小写归一。
     *
     * @param value 原值
     * @return 去空白后的小写文本；空值返回 {@code null}
     */
    private static String lower(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim().toLowerCase(Locale.ROOT);
    }
}
