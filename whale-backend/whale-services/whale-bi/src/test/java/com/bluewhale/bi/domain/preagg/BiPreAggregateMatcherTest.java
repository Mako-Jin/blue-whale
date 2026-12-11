package com.bluewhale.bi.domain.preagg;

import com.bluewhale.bi.domain.model.AggregateType;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiPreAggregate;
import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartMeasure;
import com.bluewhale.bi.domain.model.ChartSlot;
import com.bluewhale.bi.domain.model.DatasetFieldType;
import com.bluewhale.bi.domain.model.PreAggregateMeasure;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 预聚合命中判定单测：核心是「宁可回落明细，也不能算错」。
 *
 * @author BlueWhale
 */
class BiPreAggregateMatcherTest {

    @Test
    @DisplayName("维度被覆盖、度量一致时命中，COUNT 二次聚合改写为 SUM")
    void shouldMatchWhenDimensionsCovered() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM"), measure("order_cnt", "COUNT")));
        Optional<BiAggregateSource> matched = BiPreAggregateMatcher.match(definition("SUM", "COUNT"),
                slot, List.of(), fields());

        assertTrue(matched.isPresent());
        assertEquals("bi_agg_2001_sales", matched.get().table());
        assertEquals(AggregateType.SUM, matched.get().measureAggs().get("amount"));
        assertEquals(AggregateType.SUM, matched.get().measureAggs().get("order_cnt"));
    }

    @Test
    @DisplayName("图表维度比预聚合更细时回落明细")
    void shouldMissWhenChartDimensionFiner() {
        ChartSlot slot = slot(List.of("month", "region"), List.of(measure("amount", "SUM")));
        assertFalse(BiPreAggregateMatcher.match(definition("SUM", "COUNT"), slot, List.of(), fields())
                .isPresent());
    }

    @Test
    @DisplayName("聚合方式不一致时回落明细")
    void shouldMissWhenAggregateDiffers() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "AVG")));
        assertFalse(BiPreAggregateMatcher.match(definition("SUM", "COUNT"), slot, List.of(), fields())
                .isPresent());
    }

    @Test
    @DisplayName("过滤度量字段无法在汇总表上求值时回落明细")
    void shouldMissWhenFilterUsesMeasure() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")));
        List<ChartFilter> filters = List.of(filter("amount", "GT", List.of("100")));
        assertFalse(BiPreAggregateMatcher.match(definition("SUM", "COUNT"), slot, filters, fields())
                .isPresent());
    }

    @Test
    @DisplayName("过滤维度字段可以命中（维度列在汇总表内）")
    void shouldMatchWhenFilterUsesDimension() {
        BiPreAggregate definition = definition("SUM", "COUNT");
        definition.setDimensions(new ArrayList<>(List.of("month", "region")));
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")));
        List<ChartFilter> filters = List.of(filter("region", "EQ", List.of("华东")));
        assertTrue(BiPreAggregateMatcher.match(definition, slot, filters, fields()).isPresent());
    }

    @Test
    @DisplayName("停用的预聚合不参与命中")
    void shouldMissWhenDisabled() {
        BiPreAggregate definition = definition("SUM", "COUNT");
        definition.setStatus(0);
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")));
        assertFalse(BiPreAggregateMatcher.match(definition, slot, List.of(), fields()).isPresent());
    }

    @Test
    @DisplayName("未命中时不抛异常，返回空")
    void shouldReturnEmptyForNullDefinition() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")));
        assertFalse(BiPreAggregateMatcher.match(null, slot, List.of(), fields()).isPresent());
    }

    /**
     * 构造预聚合定义。
     *
     * @param firstAgg 金额聚合
     * @param secondAgg 订单数聚合
     * @return 定义
     */
    private BiPreAggregate definition(String firstAgg, String secondAgg) {
        BiPreAggregate definition = new BiPreAggregate();
        definition.setId(2001L);
        definition.setCode("sales");
        definition.setAggTable("bi_agg_2001_sales");
        definition.setStatus(1);
        definition.setDimensions(new ArrayList<>(List.of("month")));
        definition.setMeasures(new ArrayList<>(List.of(
                new PreAggregateMeasure("amount", firstAgg),
                new PreAggregateMeasure("order_cnt", secondAgg))));
        return definition;
    }

    /**
     * 构造数据集字段。
     *
     * @return 字段列表
     */
    private List<BiDatasetField> fields() {
        List<BiDatasetField> fields = new ArrayList<>();
        fields.add(field("tenant_id", DatasetFieldType.DIMENSION, "BIGINT"));
        fields.add(field("month", DatasetFieldType.TIME, "VARCHAR"));
        fields.add(field("region", DatasetFieldType.DIMENSION, "VARCHAR"));
        fields.add(field("amount", DatasetFieldType.MEASURE, "DECIMAL"));
        fields.add(field("order_cnt", DatasetFieldType.MEASURE, "BIGINT"));
        return fields;
    }

    /**
     * 构造单个字段。
     *
     * @param key 字段键
     * @param type 字段角色
     * @param sqlType 列类型
     * @return 字段
     */
    private BiDatasetField field(String key, DatasetFieldType type, String sqlType) {
        BiDatasetField field = new BiDatasetField();
        field.setFieldKey(key);
        field.setFieldLabel(key);
        field.setFieldType(type);
        field.setSqlType(sqlType);
        return field;
    }

    /**
     * 构造槽位。
     *
     * @param dimensions 维度
     * @param measures 度量
     * @return 槽位
     */
    private ChartSlot slot(List<String> dimensions, List<ChartMeasure> measures) {
        ChartSlot slot = new ChartSlot();
        slot.setDimensions(new ArrayList<>(dimensions));
        slot.setMeasures(new ArrayList<>(measures));
        return slot;
    }

    /**
     * 构造度量。
     *
     * @param field 字段键
     * @param agg 聚合编码
     * @return 度量
     */
    private ChartMeasure measure(String field, String agg) {
        ChartMeasure measure = new ChartMeasure();
        measure.setField(field);
        measure.setAgg(agg);
        return measure;
    }

    /**
     * 构造过滤条件。
     *
     * @param field 字段键
     * @param op 操作符
     * @param values 值
     * @return 过滤条件
     */
    private ChartFilter filter(String field, String op, List<String> values) {
        ChartFilter filter = new ChartFilter();
        filter.setField(field);
        filter.setOp(op);
        filter.setValues(new ArrayList<>(values));
        return filter;
    }
}
