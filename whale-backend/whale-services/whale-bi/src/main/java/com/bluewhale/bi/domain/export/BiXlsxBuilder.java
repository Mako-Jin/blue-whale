package com.bluewhale.bi.domain.export;

import com.alibaba.excel.EasyExcel;

import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * XLSX 生成器（EasyExcel，动态表头 + 敏感列掩码）。
 *
 * <p><b>为什么 XLSX 不需要前置单引号</b>：CSV 里单元格没有类型，Excel 只能靠首字符猜，
 * 于是 {@code =SUM(...)} 会被当公式执行；XLSX 是强类型格式，这里所有值都按「文本」或
 * 「数值」写入单元格（{@code cell.setCellValue(String)}），Excel 不会把文本当公式求值，
 * 因此不做 CSV 式的 {@code '} 前缀，避免改动导出数据本身。</p>
 *
 * <p><b>敏感列掩码</b>与 CSV 口径一致：敏感字段整列输出 {@code ***}。</p>
 *
 * @author BlueWhale
 */
public final class BiXlsxBuilder {

    /** 工作表名 */
    private static final String SHEET_NAME = "data";

    /** 敏感列占位 */
    private static final String MASK = "***";

    /** 日期时间文本格式（导出给人看，固定到秒） */
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiXlsxBuilder() {
    }

    /**
     * 生成 XLSX 字节。
     *
     * @param headers 表头
     * @param rows 数据行（按表头顺序）
     * @param maskedColumns 需要掩码的列下标（从 0 开始，可空）
     * @return XLSX 字节
     */
    public static byte[] build(List<String> headers, List<List<Object>> rows,
                               Set<Integer> maskedColumns) {
        Set<Integer> masked = maskedColumns == null ? Set.of() : maskedColumns;
        List<List<String>> head = new ArrayList<>();
        if (headers != null) {
            for (String header : headers) {
                List<String> column = new ArrayList<>(1);
                column.add(header == null ? "" : header);
                head.add(column);
            }
        }
        List<List<Object>> data = new ArrayList<>();
        if (rows != null) {
            for (List<Object> row : rows) {
                List<Object> values = new ArrayList<>(row == null ? 0 : row.size());
                if (row != null) {
                    for (int index = 0; index < row.size(); index++) {
                        values.add(masked.contains(index) ? MASK : normalize(row.get(index)));
                    }
                }
                data.add(values);
            }
        }
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        if (head.isEmpty()) {
            EasyExcel.write(output).sheet(SHEET_NAME).doWrite(List.of());
        } else {
            EasyExcel.write(output).head(head).sheet(SHEET_NAME).doWrite(data);
        }
        return output.toByteArray();
    }

    /**
     * 值归一：JDBC 原始的 {@code java.time} 类型转文本，避免 EasyExcel 无匹配转换器时失败。
     *
     * @param value 原始值
     * @return 可直接写单元格的值
     */
    private static Object normalize(Object value) {
        if (value instanceof LocalDateTime dateTime) {
            return DATE_TIME.format(dateTime);
        }
        if (value instanceof LocalDate date) {
            return date.toString();
        }
        if (value instanceof LocalTime time) {
            return time.toString();
        }
        return value;
    }
}
