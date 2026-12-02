package com.bluewhale.erp.analytics.infrastructure.pdf;

import com.bluewhale.erp.analytics.application.port.ReportPdfWriter;
import com.bluewhale.erp.analytics.application.view.CubeResultView;
import com.bluewhale.erp.analytics.application.view.CubeRowView;
import com.bluewhale.erp.common.ErpErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;

/**
 * {@link ReportPdfWriter} 的 PDFBox 实现（报表中心 M6-4）。
 *
 * <p>A4 纵向表格，表头与 CSV/Excel 导出口径一致：维度键、维度名称、指标、指标值、订单数；
 * 行数超过单页时自动分页并重复表头，末页追加合计行。</p>
 *
 * <p><b>中文字体</b>：Helvetica 无法编码中文，需通过 {@code erp.analytics.report.pdf.font-path}
 * 指定可读的 TrueType 字体（如 Noto Sans CJK / 思源黑体，{@code .ttf}）。未配置或不可读时回退
 * Helvetica，非 ASCII 字符以 {@code ?} 占位——这是显式降级而非静默丢字，服务端会记录告警。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class PdfBoxReportExportWriter implements ReportPdfWriter {

    /** 页边距（pt） */
    private static final float PAGE_MARGIN = 40f;

    /** 表格行高（pt） */
    private static final float ROW_HEIGHT = 20f;

    /** 标题字号 */
    private static final float TITLE_SIZE = 14f;

    /** 正文字号 */
    private static final float BODY_SIZE = 10f;

    /** 表格列宽（pt，合计 505，适配 A4 正文宽度） */
    private static final float[] COLUMN_WIDTHS = {100f, 150f, 100f, 95f, 60f};

    /** 列标题 */
    private static final String[] COLUMN_TITLES = {"维度键", "维度名称", "指标", "指标值", "订单数"};

    /** 各列最大字符数（超出以 ~ 截断，避免压列） */
    private static final int[] COLUMN_MAX_CHARS = {18, 26, 18, 16, 10};

    /** 表头底色 */
    private static final Color HEADER_FILL = new Color(0xEF, 0xEF, 0xEF);

    /** 边框线宽 */
    private static final float LINE_WIDTH = 0.5f;

    /** 单元格左内边距 */
    private static final float CELL_PADDING = 4f;

    /** 标题与副标题间距 */
    private static final float TITLE_GAP = 26f;

    /** 副标题与表头间距 */
    private static final float SUBTITLE_GAP = 18f;

    /** 文档标题 */
    private static final String DOCUMENT_TITLE = "报表导出";

    /** 合计行首列文案 */
    private static final String TOTAL_LABEL = "合计";

    /** 期间缺失时的占位 */
    private static final String RANGE_EMPTY = "全部";

    /** PDFBox 字体缓存目录系统属性 */
    private static final String FONT_CACHE_PROPERTY = "pdfbox.fontcache";

    /** 可配置的 TrueType 字体路径（为空则回退 Helvetica） */
    private final String fontPath;

    /**
     * 构造导出器。
     *
     * @param fontPath 中文字体路径（可为空，空则回退 Helvetica）
     */
    public PdfBoxReportExportWriter(
            @Value("${erp.analytics.report.pdf.font-path:}") String fontPath) {
        this.fontPath = fontPath;
        // PDFBox 首次枚举系统字体会在 pdfbox.fontcache 生成缓存；未显式配置时落到 JVM 临时目录，
        // 避免默认写入用户主目录（工作空间约定：项目数据不得落 C 盘用户目录）。
        if (System.getProperty(FONT_CACHE_PROPERTY) == null) {
            System.setProperty(FONT_CACHE_PROPERTY, System.getProperty("java.io.tmpdir"));
        }
    }

    @Override
    public byte[] writePdf(CubeResultView result) {
        try (PDDocument document = new PDDocument();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PdfFont font = loadFont(document);
            render(document, font, result);
            document.save(output);
            return output.toByteArray();
        } catch (IOException | IllegalArgumentException exception) {
            log.warn("报表 PDF 导出失败：{}", exception.getMessage());
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED);
        }
    }

    /**
     * 渲染全部分页。
     *
     * @param document PDF 文档
     * @param font 已加载字体
     * @param result 分析结果
     * @throws IOException 写文件异常
     */
    private void render(PDDocument document, PdfFont font, CubeResultView result) throws IOException {
        PDPage page = new PDPage(PDRectangle.A4);
        document.addPage(page);
        PDPageContentStream content = new PDPageContentStream(document, page);
        try {
            float y = PDRectangle.A4.getHeight() - PAGE_MARGIN;
            drawText(content, font, DOCUMENT_TITLE, PAGE_MARGIN, y, TITLE_SIZE);
            y -= TITLE_GAP;
            drawText(content, font, subtitle(result), PAGE_MARGIN, y, BODY_SIZE);
            y -= SUBTITLE_GAP;
            y = drawHeaderRow(content, font, y);

            List<CubeRowView> rows = result.getRows() == null ? List.of() : result.getRows();
            for (CubeRowView row : rows) {
                if (y - ROW_HEIGHT < PAGE_MARGIN) {
                    content.close();
                    page = new PDPage(PDRectangle.A4);
                    document.addPage(page);
                    content = new PDPageContentStream(document, page);
                    y = drawHeaderRow(content, font, PDRectangle.A4.getHeight() - PAGE_MARGIN);
                }
                drawRow(content, font, y, new String[] {
                        text(row.getDimensionKey()), text(row.getDimensionName()),
                        text(result.getMetricType()), decimal(row.getMetricValue()),
                        number(row.getOrderCount())});
                y -= ROW_HEIGHT;
            }

            if (!rows.isEmpty()) {
                if (y - ROW_HEIGHT < PAGE_MARGIN) {
                    content.close();
                    page = new PDPage(PDRectangle.A4);
                    document.addPage(page);
                    content = new PDPageContentStream(document, page);
                    y = drawHeaderRow(content, font, PDRectangle.A4.getHeight() - PAGE_MARGIN);
                }
                drawRow(content, font, y, new String[] {
                        TOTAL_LABEL, "", text(result.getMetricType()),
                        decimal(result.getTotalMetric()), number(result.getTotalOrderCount())});
            }
        } finally {
            content.close();
        }
    }

    /**
     * 绘制表头行。
     *
     * @param content 内容流
     * @param font 字体
     * @param y 行顶边 y 坐标
     * @return 下一行顶边 y 坐标
     * @throws IOException 写文件异常
     */
    private float drawHeaderRow(PDPageContentStream content, PdfFont font, float y) throws IOException {
        content.setNonStrokingColor(HEADER_FILL);
        content.addRect(PAGE_MARGIN, y - ROW_HEIGHT, tableWidth(), ROW_HEIGHT);
        content.fill();
        content.setNonStrokingColor(Color.BLACK);

        float x = PAGE_MARGIN;
        for (int index = 0; index < COLUMN_TITLES.length; index++) {
            drawCellText(content, font, COLUMN_TITLES[index], x, y, index);
            x += COLUMN_WIDTHS[index];
        }
        drawRowBorder(content, y);
        return y - ROW_HEIGHT;
    }

    /**
     * 绘制数据行。
     *
     * @param content 内容流
     * @param font 字体
     * @param y 行顶边 y 坐标
     * @param cells 各列文本
     * @throws IOException 写文件异常
     */
    private void drawRow(PDPageContentStream content, PdfFont font, float y, String[] cells)
            throws IOException {
        float x = PAGE_MARGIN;
        for (int index = 0; index < cells.length; index++) {
            drawCellText(content, font, cells[index], x, y, index);
            x += COLUMN_WIDTHS[index];
        }
        drawRowBorder(content, y);
    }

    /**
     * 绘制单元格文本（按列宽截断并做字体安全处理）。
     *
     * @param content 内容流
     * @param font 字体
     * @param value 原值
     * @param x 列左边界
     * @param y 行顶边
     * @param column 列下标
     * @throws IOException 写文件异常
     */
    private void drawCellText(PDPageContentStream content, PdfFont font, String value, float x,
                              float y, int column) throws IOException {
        String clipped = clip(value, COLUMN_MAX_CHARS[column]);
        drawText(content, font, clipped, x + CELL_PADDING, y - ROW_HEIGHT + 6, BODY_SIZE);
    }

    /**
     * 绘制行边框（上下横线与列分隔竖线）。
     *
     * @param content 内容流
     * @param y 行顶边 y 坐标
     * @throws IOException 写文件异常
     */
    private void drawRowBorder(PDPageContentStream content, float y) throws IOException {
        content.setStrokingColor(Color.BLACK);
        content.setLineWidth(LINE_WIDTH);
        float left = PAGE_MARGIN;
        float right = left + tableWidth();
        content.moveTo(left, y);
        content.lineTo(right, y);
        content.stroke();
        content.moveTo(left, y - ROW_HEIGHT);
        content.lineTo(right, y - ROW_HEIGHT);
        content.stroke();
        float x = left;
        content.moveTo(x, y);
        content.lineTo(x, y - ROW_HEIGHT);
        content.stroke();
        for (float width : COLUMN_WIDTHS) {
            x += width;
            content.moveTo(x, y);
            content.lineTo(x, y - ROW_HEIGHT);
            content.stroke();
        }
    }

    /**
     * 绘制单行文本。
     *
     * @param content 内容流
     * @param font 字体
     * @param value 原值
     * @param x 起点 x
     * @param y 基线 y
     * @param size 字号
     * @throws IOException 写文件异常
     */
    private void drawText(PDPageContentStream content, PdfFont font, String value, float x,
                          float y, float size) throws IOException {
        content.beginText();
        content.setFont(font.font(), size);
        content.newLineAtOffset(x, y);
        content.showText(safe(font, value));
        content.endText();
    }

    /**
     * 加载导出字体：优先配置的 TrueType，缺失时回退 Helvetica。
     *
     * @param document PDF 文档
     * @return 字体与其编码能力
     * @throws IOException 字体加载失败
     */
    private PdfFont loadFont(PDDocument document) throws IOException {
        if (StringUtils.hasText(fontPath)) {
            Path path = Path.of(fontPath);
            if (Files.isReadable(path)) {
                return new PdfFont(PDType0Font.load(document, path.toFile()), false);
            }
            log.warn("报表 PDF 字体不可读：{}，回退 Helvetica（非 ASCII 显示为 ?）", fontPath);
        } else {
            log.warn("未配置 erp.analytics.report.pdf.font-path，报表 PDF 中文将显示为 ?");
        }
        return new PdfFont(PDType1Font.HELVETICA, true);
    }

    /**
     * 生成副标题（指标与期间）。
     *
     * @param result 分析结果
     * @return 副标题
     */
    private static String subtitle(CubeResultView result) {
        return "指标：" + text(result.getMetricType()) + "    期间：" + range(result);
    }

    /**
     * 期间展示。
     *
     * @param result 分析结果
     * @return 期间文本
     */
    private static String range(CubeResultView result) {
        LocalDate from = result.getFromDate();
        LocalDate to = result.getToDate();
        if (from == null && to == null) {
            return RANGE_EMPTY;
        }
        return (from == null ? "最早" : from.toString()) + " ~ " + (to == null ? "至今" : to.toString());
    }

    /**
     * 文字安全化：回退字体仅保留可打印 ASCII，避免 PDFBox 编码异常。
     *
     * @param font 字体
     * @param value 原值
     * @return 可写出文本
     */
    private static String safe(PdfFont font, String value) {
        if (value == null) {
            return "";
        }
        StringBuilder builder = new StringBuilder(value.length());
        for (char ch : value.toCharArray()) {
            boolean writable = font.latinOnly()
                    ? ch >= 0x20 && ch <= 0x7E
                    : ch >= 0x20 && ch != 0x7F;
            builder.append(writable ? ch : '?');
        }
        return builder.toString();
    }

    /**
     * 按列最大字符数截断。
     *
     * @param value 原值
     * @param max 最大字符数
     * @return 截断文本
     */
    private static String clip(String value, int max) {
        String text = text(value);
        return text.length() <= max ? text : text.substring(0, max - 1) + "~";
    }

    /**
     * 空值转空串。
     *
     * @param value 原值
     * @return 非空字符串
     */
    private static String text(String value) {
        return value == null ? "" : value;
    }

    /**
     * 金额/数值展示。
     *
     * @param value 数值
     * @return 文本
     */
    private static String decimal(BigDecimal value) {
        return value == null ? "" : value.toPlainString();
    }

    /**
     * 整数展示。
     *
     * @param value 整数
     * @return 文本
     */
    private static String number(Integer value) {
        return value == null ? "" : value.toString();
    }

    /**
     * 表格总宽。
     *
     * @return 总宽
     */
    private static float tableWidth() {
        float width = 0f;
        for (float columnWidth : COLUMN_WIDTHS) {
            width += columnWidth;
        }
        return width;
    }

    /**
     * 已加载字体及其编码能力。
     *
     * @param font PDF 字体
     * @param latinOnly 是否仅支持打印 ASCII
     */
    private record PdfFont(PDFont font, boolean latinOnly) {
    }
}
