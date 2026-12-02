package com.bluewhale.erp.analytics.application.port;

import com.bluewhale.erp.analytics.application.view.CubeResultView;

/**
 * 报表导出文件渲染端口。
 *
 * <p>把多维分析结果渲染为下载文件字节流；具体格式与第三方库细节由基础设施适配器承担，
 * 应用层只依赖该端口，避免把 EasyExcel / PDFBox 等实现细节带进应用服务。</p>
 *
 * @author BlueWhale
 */
public interface ReportExportWriter {

    /**
     * 渲染 Excel（xlsx）导出文件。
     *
     * @param result 多维分析结果
     * @return xlsx 文件字节流
     */
    byte[] writeXlsx(CubeResultView result);
}
