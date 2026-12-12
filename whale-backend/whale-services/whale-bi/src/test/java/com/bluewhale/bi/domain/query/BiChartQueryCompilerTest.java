package com.bluewhale.bi.domain.query;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.AggregateType;
import com.bluewhale.bi.domain.model.BiChart;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartMeasure;
import com.bluewhale.bi.domain.model.ChartSlot;
import com.bluewhale.bi.domain.model.DatasetFieldType;
import com.bluewhale.bi.domain.preagg.BiAggregateSource;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 图表查询编译器单测（M1 安全门禁）。
 *
 * <p>覆盖四类风险：字段越界、聚合白名单、过滤值绑定、排序/TOP N 合法性。</p>
 *
 * @author BlueWhale
 */
class BiChartQueryCompilerTest {

    /** 测试租户 */
    private static final long TENANT_ID = 1001L;

    /** 服务端行数上限 */
    private static final int MAX_ROWS = 5000;

    @Test
    @DisplayName("合法槽位编译出租户过滤 + 分组 + 排序 + 行数上限")
    void shouldCompileGroupedQuery() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), "month", "ASC", null);
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "MYSQL", TENANT_ID,
                fields(), chart("line"), slot, List.of(), MAX_ROWS);

        assertTrue(compiled.getSql().contains("WHERE bi_ds.`tenant_id` = ?"));
        assertTrue(compiled.getSql().contains("FROM (\nSELECT tenant_id, month, region, amount"));
        assertTrue(compiled.getSql().contains("GROUP BY bi_ds.`month`"));
        assertTrue(compiled.getSql().contains("ORDER BY `dim_0` ASC"));
        assertTrue(compiled.getSql().contains("LIMIT 500"));
        assertFalse(compiled.getSql().contains("SELECT *"));
        assertEquals(List.of(TENANT_ID), compiled.getParams());
        assertEquals(2, compiled.getColumns().size());
        assertEquals("month", compiled.getColumns().get(0).getField());
        assertEquals("SUM", compiled.getColumns().get(1).getAgg());
    }

    @Test
    @DisplayName("引用数据集外字段被拒绝")
    void shouldRejectUnknownField() {
        ChartSlot slot = slot(List.of("drop_table"), List.of(measure("amount", "SUM")), null, null, null);
        BizException exception = assertThrows(BizException.class, () -> BiChartQueryCompiler.compile(
                dataset(), "MYSQL", TENANT_ID, fields(), chart("bar"), slot, List.of(), MAX_ROWS));
        assertEquals(BiErrorCode.CHART_FIELD_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("字段名夹带 SQL 片段被拒绝")
    void shouldRejectInjectedFieldName() {
        ChartSlot slot = slot(List.of("amount; DROP TABLE bi_chart"), List.of(measure("amount", "SUM")),
                null, null, null);
        BizException exception = assertThrows(BizException.class, () -> BiChartQueryCompiler.compile(
                dataset(), "MYSQL", TENANT_ID, fields(), chart("bar"), slot, List.of(), MAX_ROWS));
        assertEquals(BiErrorCode.CHART_FIELD_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("聚合函数白名单：未知函数与数值校验")
    void shouldRejectUnsupportedAggregate() {
        ChartSlot unknown = slot(List.of("month"), List.of(measure("amount", "EXEC")), null, null, null);
        BizException unknownError = assertThrows(BizException.class, () -> BiChartQueryCompiler.compile(
                dataset(), "MYSQL", TENANT_ID, fields(), chart("bar"), unknown, List.of(), MAX_ROWS));
        assertEquals(BiErrorCode.CHART_AGG_UNSUPPORTED, unknownError.getCode());

        ChartSlot sumOnDimension = slot(List.of("month"), List.of(measure("region", "SUM")), null, null, null);
        BizException typeError = assertThrows(BizException.class, () -> BiChartQueryCompiler.compile(
                dataset(), "MYSQL", TENANT_ID, fields(), chart("bar"), sumOnDimension, List.of(), MAX_ROWS));
        assertEquals(BiErrorCode.CHART_AGG_UNSUPPORTED, typeError.getCode());
    }

    @Test
    @DisplayName("饼图只允许一个维度")
    void shouldRejectPieWithTwoDimensions() {
        ChartSlot slot = slot(List.of("month", "region"), List.of(measure("amount", "SUM")), null, null, null);
        BizException exception = assertThrows(BizException.class, () -> BiChartQueryCompiler.compile(
                dataset(), "MYSQL", TENANT_ID, fields(), chart("pie"), slot, List.of(), MAX_ROWS));
        assertEquals(BiErrorCode.CHART_SLOT_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("维度与度量同时为空被拒绝")
    void shouldRejectEmptySlot() {
        ChartSlot slot = slot(List.of(), List.of(), null, null, null);
        BizException exception = assertThrows(BizException.class, () -> BiChartQueryCompiler.compile(
                dataset(), "MYSQL", TENANT_ID, fields(), chart("table"), slot, List.of(), MAX_ROWS));
        assertEquals(BiErrorCode.CHART_SLOT_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("TOP N 自动按首个度量降序并截断行数")
    void shouldApplyTopN() {
        ChartSlot slot = slot(List.of("region"), List.of(measure("amount", "SUM")), null, null, 10);
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "MYSQL", TENANT_ID,
                fields(), chart("bar"), slot, List.of(), MAX_ROWS);
        assertTrue(compiled.getSql().contains("ORDER BY `measure_0` DESC"));
        assertTrue(compiled.getSql().endsWith("LIMIT 10"));
        assertEquals(10, compiled.getLimit());
    }

    @Test
    @DisplayName("过滤值全部走参数绑定，IN 展开为多个占位")
    void shouldBindFilterValues() {
        ChartFilter amountFilter = filter("amount", "GT", List.of("100.5"));
        ChartFilter regionFilter = filter("region", "IN", List.of("华东", "华南"));
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), "month", "ASC", null);
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "MYSQL", TENANT_ID,
                fields(), chart("line"), slot, List.of(amountFilter, regionFilter), MAX_ROWS);

        assertTrue(compiled.getSql().contains("bi_ds.`amount` > ?"));
        assertTrue(compiled.getSql().contains("bi_ds.`region` IN (?, ?)"));
        assertEquals(TENANT_ID, compiled.getParams().get(0));
        assertEquals(new BigDecimal("100.5"), compiled.getParams().get(1));
        assertEquals("华东", compiled.getParams().get(2));
        assertEquals("华南", compiled.getParams().get(3));
    }

    @Test
    @DisplayName("非法过滤操作符被拒绝")
    void shouldRejectUnsupportedFilterOperator() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), null, null, null);
        BizException exception = assertThrows(BizException.class, () -> BiChartQueryCompiler.compile(
                dataset(), "MYSQL", TENANT_ID, fields(), chart("bar"), slot,
                List.of(filter("amount", "OR 1=1", List.of("1"))), MAX_ROWS));
        assertEquals(BiErrorCode.CHART_FILTER_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("排序字段必须来自已选槽位")
    void shouldRejectSortOutsideSlot() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), "region", "ASC", null);
        BizException exception = assertThrows(BizException.class, () -> BiChartQueryCompiler.compile(
                dataset(), "MYSQL", TENANT_ID, fields(), chart("line"), slot, List.of(), MAX_ROWS));
        assertEquals(BiErrorCode.CHART_SORT_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("PostgreSQL 方言使用双引号引用标识符")
    void shouldQuoteIdentifierByDialect() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), null, null, null);
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "POSTGRESQL", TENANT_ID,
                fields(), chart("line"), slot, List.of(), MAX_ROWS);
        assertTrue(compiled.getSql().contains("WHERE bi_ds.\"tenant_id\" = ?"));
        assertTrue(compiled.getSql().contains("bi_ds.\"month\""));
    }

    @Test
    @DisplayName("抽取模式数据集改读自有宽表，不再直连业务库 SQL")
    void shouldCompileExtractDatasetFromWideTable() {
        BiDataset dataset = dataset();
        dataset.setSourceMode("EXTRACT");
        dataset.setExtractTable("bi_ext_1001_sales_fact");
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), null, null, null);
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset, "MYSQL", TENANT_ID,
                fields(), chart("line"), slot, List.of(), MAX_ROWS);

        assertTrue(compiled.getSql().contains("FROM (\nSELECT * FROM `bi_ext_1001_sales_fact`"));
        assertFalse(compiled.getSql().contains("v_erp_bi_sales"));
    }

    @Test
    @DisplayName("抽取数据集宽表名非法时拒绝编译")
    void shouldRejectIllegalExtractTable() {
        BiDataset dataset = dataset();
        dataset.setSourceMode("EXTRACT");
        dataset.setExtractTable("bi_ext_demo; DROP TABLE bi_dataset");
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), null, null, null);
        BizException exception = assertThrows(BizException.class, () -> BiChartQueryCompiler.compile(
                dataset, "MYSQL", TENANT_ID, fields(), chart("line"), slot, List.of(), MAX_ROWS));
        assertEquals(BiErrorCode.EXTRACT_TABLE_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("指标卡无维度时不生成 GROUP BY")
    void shouldCompileMetricWithoutGroupBy() {
        ChartSlot slot = slot(List.of(), List.of(measure("amount", "SUM")), null, null, null);
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "MYSQL", TENANT_ID,
                fields(), chart("metric"), slot, List.of(), MAX_ROWS);
        assertFalse(compiled.getSql().contains("GROUP BY"));
        assertEquals(1, compiled.getColumns().size());
        assertEquals(AggregateType.SUM.getCode(), compiled.getColumns().get(0).getAgg());
    }

    @Test
    @DisplayName("命中预聚合时派生表换成汇总表，结果列仍展示图表配置的聚合")
    void shouldCompileFromAggregateTable() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "COUNT")), null, null, null);
        BiAggregateSource source = new BiAggregateSource("bi_agg_2001_sales_month",
                java.util.Map.of("amount", AggregateType.SUM));
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "MYSQL", TENANT_ID,
                fields(), chart("line"), slot, List.of(), MAX_ROWS, source);

        assertTrue(compiled.getSql().contains("FROM (\nSELECT * FROM `bi_agg_2001_sales_month`"));
        assertFalse(compiled.getSql().contains("v_erp_bi_sales"));
        assertTrue(compiled.getSql().contains("SUM(bi_ds.`amount`) AS `measure_0`"));
        assertEquals(AggregateType.COUNT.getCode(), compiled.getColumns().get(1).getAgg());
    }

    @Test
    @DisplayName("未命中预聚合时仍读数据集原始来源")
    void shouldFallBackToDatasetSourceWithoutAggregate() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), null, null, null);
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "MYSQL", TENANT_ID,
                fields(), chart("line"), slot, List.of(), MAX_ROWS, null);
        assertTrue(compiled.getSql().contains("FROM (\nSELECT tenant_id, month, region, amount"));
        assertTrue(compiled.getSql().contains("SUM(bi_ds.`amount`) AS `measure_0`"));
    }

    @Test
    @DisplayName("行级 SELF 范围追加等值条件，绑定顺序为租户 → 范围 → 过滤")
    void shouldAppendSelfScopeAfterTenant() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), null, null, null);
        ChartFilter filter = filter("region", "IN", List.of("华东", "华南"));
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "MYSQL", TENANT_ID,
                fields(), chart("line"), slot, List.of(filter), MAX_ROWS, null,
                BiScopeFilter.equals("owner_user_id", 77L));

        assertTrue(compiled.getSql().contains("bi_ds.`tenant_id` = ? AND bi_ds.`owner_user_id` = ?"));
        assertTrue(compiled.getSql().contains("AND bi_ds.`region` IN (?, ?)"));
        assertEquals(List.of(TENANT_ID, 77L, "华东", "华南"), compiled.getParams());
    }

    @Test
    @DisplayName("行级 DEPT 范围展开为 IN，参数排在过滤参数之前")
    void shouldAppendDeptScopeBeforeFilters() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), null, null, null);
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "MYSQL", TENANT_ID,
                fields(), chart("line"), slot, List.of(filter("amount", "GT", List.of("10"))), MAX_ROWS,
                null, BiScopeFilter.in("dept_id", List.of(5L, 6L)));

        assertTrue(compiled.getSql().contains("bi_ds.`dept_id` IN (?, ?)"));
        assertEquals(TENANT_ID, compiled.getParams().get(0));
        assertEquals(5L, compiled.getParams().get(1));
        assertEquals(6L, compiled.getParams().get(2));
        assertEquals(BigDecimal.TEN, compiled.getParams().get(3));
    }

    @Test
    @DisplayName("无法映射的行级范围编译为恒假条件，仍保留租户条件")
    void shouldCompileDenyScopeAsAlwaysFalse() {
        ChartSlot slot = slot(List.of("month"), List.of(measure("amount", "SUM")), null, null, null);
        CompiledQuery compiled = BiChartQueryCompiler.compile(dataset(), "MYSQL", TENANT_ID,
                fields(), chart("line"), slot, List.of(), MAX_ROWS, null,
                BiScopeFilter.deny("no-dept"));

        assertTrue(compiled.getSql().contains("bi_ds.`tenant_id` = ? AND 1 = 0"));
        assertEquals(List.of(TENANT_ID), compiled.getParams());
    }

    /**
     * 构造测试图表。
     *
     * @param type 图表类型编码
     * @return 图表
     */
    private BiChart chart(String type) {
        BiChart chart = new BiChart();
        chart.setChartType(type);
        return chart;
    }

    /**
     * 构造数据集。
     *
     * @return 数据集
     */
    private BiDataset dataset() {
        BiDataset dataset = new BiDataset();
        dataset.setSqlText("SELECT tenant_id, month, region, amount FROM v_erp_bi_sales");
        dataset.setTenantColumn("tenant_id");
        return dataset;
    }

    /**
     * 构造字段元数据。
     *
     * @return 字段列表
     */
    private List<BiDatasetField> fields() {
        List<BiDatasetField> fields = new ArrayList<>();
        fields.add(field("tenant_id", "租户", DatasetFieldType.DIMENSION, "BIGINT"));
        fields.add(field("month", "月份", DatasetFieldType.TIME, "VARCHAR"));
        fields.add(field("region", "区域", DatasetFieldType.DIMENSION, "VARCHAR"));
        fields.add(field("amount", "销售额", DatasetFieldType.MEASURE, "DECIMAL"));
        return fields;
    }

    /**
     * 构造单个字段。
     *
     * @param key 字段键
     * @param label 显示名
     * @param type 字段角色
     * @param sqlType 列类型
     * @return 字段
     */
    private BiDatasetField field(String key, String label, DatasetFieldType type, String sqlType) {
        BiDatasetField field = new BiDatasetField();
        field.setFieldKey(key);
        field.setFieldLabel(label);
        field.setFieldType(type);
        field.setSqlType(sqlType);
        return field;
    }

    /**
     * 构造槽位。
     *
     * @param dimensions 维度键
     * @param measures 度量
     * @param sortField 排序字段
     * @param sortOrder 排序方向
     * @param topN TOP N
     * @return 槽位
     */
    private ChartSlot slot(List<String> dimensions, List<ChartMeasure> measures,
                           String sortField, String sortOrder, Integer topN) {
        ChartSlot slot = new ChartSlot();
        slot.setDimensions(new ArrayList<>(dimensions));
        slot.setMeasures(new ArrayList<>(measures));
        slot.setSortField(sortField);
        slot.setSortOrder(sortOrder);
        slot.setTopN(topN);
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
