package com.bluewhale.erp.analytics.application.port;

import com.bluewhale.erp.analytics.application.view.CubeResultView;

/**
 * 报表 PDF 导出渲染端口。
 *
 * <p>应用层只依赖该端口，PDFBox、字体加载等实现细节留在基础设施适配器。</p>
 *
 * @author BlueWhale
 */
public interface ReportPdfWriter {

    /**
     * 渲染 PDF 导出文件。
     *
     * @param result 多维分析结果
     * @return PDF 文件字节流
     */
    byte[] writePdf(CubeResultView result);
}
