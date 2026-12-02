package com.bluewhale.erp.analytics.infrastructure.spreadsheet;

import com.alibaba.excel.EasyExcel;
import com.alibaba.excel.context.AnalysisContext;
import com.alibaba.excel.event.AnalysisEventListener;
import com.bluewhale.erp.analytics.application.view.CubeResultView;
import com.bluewhale.erp.analytics.application.view.CubeRowView;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link EasyExcelReportExportWriter} 单元测试：表头与明细行写出。
 *
 * @author BlueWhale
 */
class EasyExcelReportExportWriterTest {

    private final EasyExcelReportExportWriter writer = new EasyExcelReportExportWriter();

    @Test
    @DisplayName("导出 XLSX 含表头与维度明细行")
    void shouldWriteXlsxWithHeadAndRows() {
        CubeRowView row = new CubeRowView();
        row.setDimensionKey("C001");
        row.setDimensionName("客户一");
        row.setMetricValue(new BigDecimal("100"));
        row.setOrderCount(2);
        CubeResultView result = new CubeResultView();
        result.setMetricType("REVENUE");
        result.setRows(List.of(row));

        byte[] bytes = writer.writeXlsx(result);

        List<Map<Integer, String>> rows = read(bytes);
        assertEquals("维度键", rows.get(0).get(0));
        assertEquals("维度名称", rows.get(0).get(1));
        assertEquals("指标", rows.get(0).get(2));
        assertEquals("指标值", rows.get(0).get(3));
        assertEquals("订单数", rows.get(0).get(4));
        assertEquals("C001", rows.get(1).get(0));
        assertEquals("客户一", rows.get(1).get(1));
        assertEquals("REVENUE", rows.get(1).get(2));
        assertTrue(rows.get(1).get(3).startsWith("100"));
        assertEquals("2", rows.get(1).get(4));
    }

    @Test
    @DisplayName("空明细只写表头")
    void shouldWriteHeadOnlyWhenRowsEmpty() {
        CubeResultView result = new CubeResultView();
        result.setMetricType("REVENUE");
        result.setRows(List.of());

        List<Map<Integer, String>> rows = read(writer.writeXlsx(result));

        assertEquals(1, rows.size());
        assertEquals("维度键", rows.get(0).get(0));
    }

    /**
     * 读回 xlsx 行数据（含表头行）。
     *
     * @param bytes xlsx 字节流
     * @return 行数据
     */
    private List<Map<Integer, String>> read(byte[] bytes) {
        List<Map<Integer, String>> rows = new ArrayList<>();
        EasyExcel.read(new ByteArrayInputStream(bytes), new AnalysisEventListener<Map<Integer, String>>() {
            @Override
            public void invoke(Map<Integer, String> data, AnalysisContext context) {
                rows.add(data);
            }

            @Override
            public void doAfterAllAnalysed(AnalysisContext context) {
                // 无需额外处理
            }
        // headRowNumber(0)：表头也按数据行读回，便于断言列标题
        }).headRowNumber(0).sheet().doRead();
        return rows;
    }
}
