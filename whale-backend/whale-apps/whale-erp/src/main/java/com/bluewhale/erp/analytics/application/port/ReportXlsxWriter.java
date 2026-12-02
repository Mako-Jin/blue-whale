package com.bluewhale.erp.analytics.application.port;

import com.bluewhale.erp.analytics.application.view.CubeResultView;

/**
 * 报表 Excel（xlsx）导出渲染端口。
 *
 * <p>应用层只依赖该端口，EasyExcel 等实现细节留在基础设施适配器。</p>
 *
 * @author BlueWhale
 */
public interface ReportXlsxWriter {

    /**
     * 渲染 Excel 导出文件。
     *
     * @param result 多维分析结果
     * @return xlsx 文件字节流
     */
    byte[] writeXlsx(CubeResultView result);
}
