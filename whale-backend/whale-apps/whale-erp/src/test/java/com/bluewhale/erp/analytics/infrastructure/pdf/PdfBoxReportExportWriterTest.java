package com.bluewhale.erp.analytics.infrastructure.pdf;

import com.bluewhale.erp.analytics.application.view.CubeResultView;
import com.bluewhale.erp.analytics.application.view.CubeRowView;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link PdfBoxReportExportWriter} 单元测试：默认无中文字体时回退 Helvetica，仅断言 ASCII 内容。
 *
 * @author BlueWhale
 */
class PdfBoxReportExportWriterTest {

    private final PdfBoxReportExportWriter writer = new PdfBoxReportExportWriter("");

    @Test
    @DisplayName("导出 PDF 含明细与合计行")
    void shouldWritePdfWithRows() throws IOException {
        byte[] bytes = writer.writePdf(cube(2));

        assertTrue(new String(bytes, 0, 4, StandardCharsets.ISO_8859_1).startsWith("%PDF"));
        try (PDDocument document = PDDocument.load(bytes)) {
            assertEquals(1, document.getNumberOfPages());
            String text = new PDFTextStripper().getText(document);
            assertTrue(text.contains("C001"));
            assertTrue(text.contains("REVENUE"));
            assertTrue(text.contains("2026-11-01"));
            assertTrue(text.contains("100"));
        }
    }

    @Test
    @DisplayName("明细超出一页时自动分页")
    void shouldPaginateWhenRowsExceedPage() throws IOException {
        byte[] bytes = writer.writePdf(cube(60));

        try (PDDocument document = PDDocument.load(bytes)) {
            assertTrue(document.getNumberOfPages() >= 2);
        }
    }

    /**
     * 构造分析结果。
     *
     * @param rowCount 明细行数
     * @return 分析结果
     */
    private CubeResultView cube(int rowCount) {
        List<CubeRowView> rows = new ArrayList<>(rowCount);
        for (int index = 0; index < rowCount; index++) {
            CubeRowView row = new CubeRowView();
            row.setDimensionKey(String.format("C%03d", index + 1));
            row.setDimensionName("Customer " + (index + 1));
            row.setMetricValue(new BigDecimal("100"));
            row.setOrderCount(2);
            rows.add(row);
        }
        CubeResultView result = new CubeResultView();
        result.setMetricType("REVENUE");
        result.setFromDate(LocalDate.of(2026, 11, 1));
        result.setToDate(LocalDate.of(2026, 11, 30));
        result.setRows(rows);
        result.setTotalMetric(new BigDecimal("100").multiply(BigDecimal.valueOf(rowCount)));
        result.setTotalOrderCount(2 * rowCount);
        return result;
    }
}
