package com.bluewhale.erp.analytics.infrastructure.spreadsheet;

import com.alibaba.excel.EasyExcel;
import com.bluewhale.erp.analytics.application.port.ReportExportWriter;
import com.bluewhale.erp.analytics.application.view.CubeResultView;
import com.bluewhale.erp.analytics.application.view.CubeRowView;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * {@link ReportExportWriter} 的 EasyExcel 实现（报表中心 M6-4）。
 *
 * <p>表头与 CSV 导出口径保持一致：维度键、维度名称、指标、指标值、订单数。</p>
 *
 * @author BlueWhale
 */
@Component
public class EasyExcelReportExportWriter implements ReportExportWriter {

    /** 导出工作表名称 */
    private static final String SHEET_NAME = "报表导出";

    @Override
    public byte[] writeXlsx(CubeResultView result) {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        EasyExcel.write(output).head(head()).sheet(SHEET_NAME).doWrite(toSheetRows(result));
        return output.toByteArray();
    }

    /**
     * 固定表头。
     *
     * @return 表头
     */
    private static List<List<String>> head() {
        return Arrays.asList(
                List.of("维度键"),
                List.of("维度名称"),
                List.of("指标"),
                List.of("指标值"),
                List.of("订单数"));
    }

    /**
     * 分析结果 → 表格行（列顺序与表头一致；空值写空串）。
     *
     * @param result 多维分析结果
     * @return 表格行
     */
    private static List<List<Object>> toSheetRows(CubeResultView result) {
        List<CubeRowView> rows = result.getRows() == null ? List.of() : result.getRows();
        List<List<Object>> sheetRows = new ArrayList<>(rows.size());
        for (CubeRowView row : rows) {
            sheetRows.add(Arrays.asList(
                    nullToEmpty(row.getDimensionKey()),
                    nullToEmpty(row.getDimensionName()),
                    nullToEmpty(result.getMetricType()),
                    row.getMetricValue() == null ? BigDecimal.ZERO : row.getMetricValue(),
                    row.getOrderCount() == null ? 0 : row.getOrderCount()));
        }
        return sheetRows;
    }

    /**
     * 空值转空串。
     *
     * @param value 原值
     * @return 非空字符串
     */
    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
