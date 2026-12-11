package com.bluewhale.bi.domain.extract;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 抽取命名与类型映射单测：宽表名安全边界、类型白名单、水位文本化。
 *
 * @author BlueWhale
 */
class BiExtractNamesTest {

    @Test
    @DisplayName("宽表名带主键与清洗后的编码后缀")
    void shouldBuildTableName() {
        assertEquals("bi_ext_1001_sales_fact", BiExtractNames.tableName(1001L, "sales-fact"));
        assertEquals("bi_ext_1001_sales_2024", BiExtractNames.tableName(1001L, "Sales 2024"));
        assertEquals("bi_ext_1001", BiExtractNames.tableName(1001L, "中文编码"));
    }

    @Test
    @DisplayName("超长编码截断后表名不超过 64 字符")
    void shouldTruncateLongTableName() {
        String table = BiExtractNames.tableName(1234567890123456789L, "a".repeat(80));
        assertTrue(table.length() <= 64);
        assertTrue(table.startsWith("bi_ext_1234567890123456789"));
    }

    @Test
    @DisplayName("宽表名必须带服务端前缀且为小写标识符")
    void shouldRejectIllegalTableName() {
        BizException lowercase = assertThrows(BizException.class,
                () -> BiExtractNames.requireTable("bi_ext_1001_sales; DROP TABLE bi_dataset"));
        assertEquals(BiErrorCode.EXTRACT_TABLE_INVALID, lowercase.getCode());
        BizException foreign = assertThrows(BizException.class,
                () -> BiExtractNames.requireTable("bi_dataset"));
        assertEquals(BiErrorCode.EXTRACT_TABLE_INVALID, foreign.getCode());
        assertEquals("bi_ext_1001_sales", BiExtractNames.requireTable("bi_ext_1001_sales"));
    }

    @Test
    @DisplayName("字段名必须是合法标识符")
    void shouldValidateColumns() {
        BiExtractNames.requireColumns(List.of("tenant_id", "amount"));
        BizException exception = assertThrows(BizException.class,
                () -> BiExtractNames.requireIdentifier("amount desc", "字段"));
        assertEquals(BiErrorCode.EXTRACT_FIELD_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("类型映射走白名单，未知类型回落 VARCHAR")
    void shouldMapColumnType() {
        assertEquals("BIGINT", BiExtractNames.columnType("BIGINT"));
        assertEquals("BIGINT", BiExtractNames.columnType("INT UNSIGNED"));
        assertEquals("DECIMAL(38,6)", BiExtractNames.columnType("DECIMAL(18,2)"));
        assertEquals("DATETIME(3)", BiExtractNames.columnType("DATETIME"));
        assertEquals("DATE", BiExtractNames.columnType("DATE"));
        assertEquals("TEXT", BiExtractNames.columnType("LONGTEXT"));
        assertEquals("VARCHAR(1024)", BiExtractNames.columnType("GEOMETRY"));
        assertTrue(BiExtractNames.isNumeric("DECIMAL"));
        assertFalse(BiExtractNames.isNumeric("VARCHAR"));
    }

    @Test
    @DisplayName("水位值格式化为可直接比较的文本")
    void shouldFormatWatermark() {
        assertEquals("2026-12-11 10:00:00",
                BiExtractNames.watermarkText(LocalDateTime.of(2026, 12, 11, 10, 0, 0)));
        assertEquals("2026-12-11 10:00:00",
                BiExtractNames.watermarkText(Timestamp.valueOf("2026-12-11 10:00:00")));
        assertEquals("123.00", BiExtractNames.watermarkText(new BigDecimal("123.00")));
        assertEquals("2026-12-11", BiExtractNames.watermarkText(java.sql.Date.valueOf("2026-12-11")));
        assertNull(BiExtractNames.watermarkText(null));
    }
}
