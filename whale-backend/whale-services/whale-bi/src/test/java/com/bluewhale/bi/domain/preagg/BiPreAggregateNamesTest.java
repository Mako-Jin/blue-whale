package com.bluewhale.bi.domain.preagg;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.model.AggregateType;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 预聚合汇总表命名与列类型单测（DDL 安全边界）。
 *
 * @author BlueWhale
 */
class BiPreAggregateNamesTest {

    @Test
    @DisplayName("汇总表名带 bi_agg_ 前缀与预聚合主键")
    void shouldGenerateTableName() {
        assertEquals("bi_agg_2001_sales_month", BiPreAggregateNames.tableName(2001L, "sales-month"));
    }

    @Test
    @DisplayName("汇总表名超长时截断到 MySQL 标识符上限")
    void shouldTruncateLongTableName() {
        String table = BiPreAggregateNames.tableName(2001L, "a".repeat(80));
        assertTrue(table.length() <= 64);
        assertTrue(table.startsWith("bi_agg_2001_a"));
    }

    @Test
    @DisplayName("其它前缀或注入内容一律拒绝")
    void shouldRejectIllegalTable() {
        BizException exception = assertThrows(BizException.class,
                () -> BiPreAggregateNames.requireTable("bi_ext_2001_sales"));
        assertEquals(BiErrorCode.PRE_AGGREGATE_TABLE_INVALID, exception.getCode());
        assertThrows(BizException.class,
                () -> BiPreAggregateNames.requireTable("bi_agg_1; DROP TABLE bi_dataset"));
    }

    @Test
    @DisplayName("计数列固定 BIGINT，求和列固定 DECIMAL")
    void shouldMapMeasureColumnType() {
        assertEquals("BIGINT", BiPreAggregateNames.measureColumnType(AggregateType.COUNT, "VARCHAR"));
        assertEquals("DECIMAL(38,6)", BiPreAggregateNames.measureColumnType(AggregateType.SUM, "BIGINT"));
        assertEquals("DATETIME(3)", BiPreAggregateNames.measureColumnType(AggregateType.MAX, "DATETIME"));
    }

    @Test
    @DisplayName("维度列沿用宽表类型映射")
    void shouldMapDimensionColumnType() {
        assertEquals("VARCHAR(1024)", BiPreAggregateNames.dimensionColumnType("VARCHAR"));
        assertEquals("DECIMAL(38,6)", BiPreAggregateNames.dimensionColumnType("DECIMAL(10,2)"));
    }
}
