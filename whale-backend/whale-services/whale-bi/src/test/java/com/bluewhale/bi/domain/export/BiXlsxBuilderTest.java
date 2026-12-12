package com.bluewhale.bi.domain.export;

import com.alibaba.excel.EasyExcel;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * XLSX 生成器单测：文件头、表头与数据行回读、公式文本化与敏感列掩码。
 *
 * @author BlueWhale
 */
class BiXlsxBuilderTest {

    @Test
    @DisplayName("输出合法 xlsx：以 ZIP 魔数 PK\\x03\\x04 开头")
    void shouldWriteZipHeader() {
        byte[] bytes = BiXlsxBuilder.build(List.of("月份", "金额"),
                List.of(List.of("2026-01", 100)), Set.of());
        assertEquals('P', bytes[0]);
        assertEquals('K', bytes[1]);
        assertEquals(3, bytes[2]);
        assertEquals(4, bytes[3]);
    }

    @Test
    @DisplayName("回读表头与数据行，数值列保持数值")
    void shouldReadBackHeaderAndRows() {
        byte[] bytes = BiXlsxBuilder.build(List.of("月份", "金额"),
                List.of(List.of("2026-01", 100), List.of("2026-02", 200)), Set.of());
        List<Map<Integer, String>> rows = read(bytes);
        assertEquals(3, rows.size());
        assertEquals("月份", rows.get(0).get(0));
        assertEquals("金额", rows.get(0).get(1));
        assertEquals("2026-01", rows.get(1).get(0));
        assertEquals("100", rows.get(1).get(1));
        assertEquals("2026-02", rows.get(2).get(0));
    }

    @Test
    @DisplayName("以 = 开头的值按文本写入，回读仍是原始字符串而非公式结果")
    void shouldKeepFormulaLikeValueAsText() {
        byte[] bytes = BiXlsxBuilder.build(List.of("v"), List.of(List.of("=SUM(A1:A2)")), Set.of());
        List<Map<Integer, String>> rows = read(bytes);
        assertEquals("=SUM(A1:A2)", rows.get(1).get(0));
    }

    @Test
    @DisplayName("敏感列整列输出 ***，其余列保持原值")
    void shouldMaskSensitiveColumns() {
        byte[] bytes = BiXlsxBuilder.build(List.of("手机号", "金额"),
                List.of(List.of("13800000000", 100)), Set.of(0));
        List<Map<Integer, String>> rows = read(bytes);
        assertEquals("***", rows.get(1).get(0));
        assertEquals("100", rows.get(1).get(1));
    }

    @Test
    @DisplayName("空值与 java.time 值都能写出，null 行集合只保留表头")
    void shouldHandleNullsAndTimeValues() {
        byte[] bytes = BiXlsxBuilder.build(List.of("时间", "空值"),
                List.of(Arrays.asList(LocalDateTime.of(2026, 12, 12, 9, 30, 0), null)), Set.of());
        List<Map<Integer, String>> rows = read(bytes);
        assertEquals(2, rows.size());
        assertEquals("2026-12-12 09:30:00", rows.get(1).get(0));
        byte[] headerOnly = BiXlsxBuilder.build(List.of("a"), null, null);
        assertEquals(1, read(headerOnly).size());
    }

    /**
     * 用 EasyExcel 回读单元格文本（表头也按数据行读，避免被当表头吞掉）。
     *
     * @param bytes xlsx 字节
     * @return 逐行单元格文本
     */
    private List<Map<Integer, String>> read(byte[] bytes) {
        return EasyExcel.read(new ByteArrayInputStream(bytes)).headRowNumber(0).sheet().doReadSync();
    }
}
