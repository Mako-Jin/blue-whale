package com.bluewhale.bi.domain.export;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;

/**
 * CSV 生成器（带 BOM、公式注入防护与敏感列掩码）。
 *
 * <p><b>为什么必须做公式注入防护</b>：导出内容来自业务库，单元格以 {@code = + - @}
 * 开头时 Excel / WPS 会当公式执行（如 {@code =HYPERLINK(...)}、{@code @SUM(...)}），
 * 属于「把数据里的恶意串变成客户端命令」。统一前置单引号使其回到文本语义。</p>
 *
 * <p><b>敏感列掩码</b>：数据集字段带 {@code sensitive} 标记时整列输出 {@code ***}，
 * 导出通道不做「按人脱敏」——BI 没有字段级授权模型，宁可不出也不猜。</p>
 *
 * @author BlueWhale
 */
public final class BiCsvBuilder {

    /** UTF-8 BOM：缺它 Excel 打开中文表头是乱码 */
    private static final char BOM = '\uFEFF';

    /** 敏感列占位 */
    private static final String MASK = "***";

    /** 公式注入前缀字符 */
    private static final String FORMULA_PREFIXES = "=+-@\t\r";

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiCsvBuilder() {
    }

    /**
     * 生成 CSV 字节（UTF-8 + BOM）。
     *
     * @param headers 表头
     * @param rows 数据行（按表头顺序）
     * @param maskedColumns 需要掩码的列下标（从 0 开始，可空）
     * @return CSV 字节
     */
    public static byte[] build(List<String> headers, List<List<Object>> rows,
                               Set<Integer> maskedColumns) {
        Set<Integer> masked = maskedColumns == null ? Set.of() : maskedColumns;
        StringBuilder builder = new StringBuilder();
        builder.append(BOM);
        appendRow(builder, headers, Set.of());
        if (rows != null) {
            for (List<Object> row : rows) {
                appendRow(builder, row, masked);
            }
        }
        return builder.toString().getBytes(StandardCharsets.UTF_8);
    }

    /**
     * 追加一行。
     *
     * @param builder 目标
     * @param values 列值
     * @param maskedColumns 掩码列下标
     */
    private static void appendRow(StringBuilder builder, List<?> values, Set<Integer> maskedColumns) {
        int size = values == null ? 0 : values.size();
        for (int index = 0; index < size; index++) {
            if (index > 0) {
                builder.append(',');
            }
            builder.append(cell(values.get(index), maskedColumns.contains(index)));
        }
        builder.append("\r\n");
    }

    /**
     * 单元格转义。
     *
     * @param value 原始值
     * @param masked 是否掩码
     * @return 可写入 CSV 的文本
     */
    private static String cell(Object value, boolean masked) {
        if (masked) {
            return MASK;
        }
        if (value == null) {
            return "";
        }
        String text = String.valueOf(value);
        if (!text.isEmpty() && FORMULA_PREFIXES.indexOf(text.charAt(0)) >= 0) {
            text = "'" + text;
        }
        if (text.indexOf(',') >= 0 || text.indexOf('"') >= 0
                || text.indexOf('\n') >= 0 || text.indexOf('\r') >= 0) {
            return '"' + text.replace("\"", "\"\"") + '"';
        }
        return text;
    }
}
