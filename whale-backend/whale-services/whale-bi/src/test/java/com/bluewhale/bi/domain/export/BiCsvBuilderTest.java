package com.bluewhale.bi.domain.export;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * CSV 生成器单测：BOM、公式注入防护、引号转义与敏感列掩码。
 *
 * @author BlueWhale
 */
class BiCsvBuilderTest {

    @Test
    @DisplayName("输出带 UTF-8 BOM，且表头与数据行以 CRLF 分隔")
    void shouldWriteBomAndCrlf() {
        byte[] bytes = BiCsvBuilder.build(List.of("月份", "金额"),
                List.of(List.of("2026-01", 100)), Set.of());
        assertEquals((byte) 0xEF, bytes[0]);
        assertEquals((byte) 0xBB, bytes[1]);
        assertEquals((byte) 0xBF, bytes[2]);
        String text = new String(bytes, StandardCharsets.UTF_8).substring(1);
        assertEquals("月份,金额\r\n2026-01,100\r\n", text);
    }

    @Test
    @DisplayName("以 = + - @ 开头的单元格前置单引号，避免被 Excel 当公式执行")
    void shouldEscapeFormulaInjection() {
        byte[] bytes = BiCsvBuilder.build(List.of("v"),
                List.of(List.of("=SUM(A1:A2)"), List.of("+1"), List.of("-1"), List.of("@cmd")), Set.of());
        String text = new String(bytes, StandardCharsets.UTF_8);
        assertTrue(text.contains("'=SUM(A1:A2)"));
        assertTrue(text.contains("'+1"));
        assertTrue(text.contains("'-1"));
        assertTrue(text.contains("'@cmd"));
    }

    @Test
    @DisplayName("含逗号或引号的值按 CSV 规则加引号并转义双引号")
    void shouldQuoteCommaAndQuote() {
        byte[] bytes = BiCsvBuilder.build(List.of("v"), List.of(List.of("a,b"), List.of("say \"hi\"")), Set.of());
        String text = new String(bytes, StandardCharsets.UTF_8);
        assertTrue(text.contains("\"a,b\""));
        assertTrue(text.contains("\"say \"\"hi\"\"\""));
    }

    @Test
    @DisplayName("敏感列整列输出 ***，其余列保持原值")
    void shouldMaskSensitiveColumns() {
        byte[] bytes = BiCsvBuilder.build(List.of("手机号", "金额"),
                List.of(List.of("13800000000", 100)), Set.of(0));
        String text = new String(bytes, StandardCharsets.UTF_8);
        assertTrue(text.contains("***,100"));
    }

    @Test
    @DisplayName("空值输出空单元格，null 行集合只输出表头")
    void shouldHandleNulls() {
        byte[] withNull = BiCsvBuilder.build(List.of("a", "b"), List.of(java.util.Arrays.asList("x", null)), Set.of());
        assertTrue(new String(withNull, StandardCharsets.UTF_8).contains("x,\r\n"));
        byte[] headerOnly = BiCsvBuilder.build(List.of("a"), null, null);
        assertEquals("a\r\n", new String(headerOnly, StandardCharsets.UTF_8).substring(1));
    }
}
