package com.bluewhale.erp.analytics.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.analytics.application.view.ReportExportTaskView;
import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;

import java.time.LocalDate;

/**
 * 报表异步导出应用服务。
 *
 * @author BlueWhale
 */
public interface ReportExportAppService {

    /**
     * 创建异步导出任务（事务内落库，提交后异步执行）。
     *
     * @param reportNo    报表编号
     * @param format      导出格式（XLSX / PDF，空默认 XLSX）
     * @param from        日期起
     * @param to          日期止
     * @param requestedBy 发起人用户ID
     * @return 导出任务
     */
    ReportExportTaskView create(String reportNo, String format, LocalDate from, LocalDate to,
                                Long requestedBy);

    /**
     * 查询导出任务状态。
     *
     * @param taskNo 任务编号
     * @return 导出任务
     */
    ReportExportTaskView get(String taskNo);

    /**
     * 分页查询导出任务。
     *
     * @param query 查询条件
     * @return 分页结果
     */
    PageResult<ReportExportTaskView> pageTasks(AnalyticsQuery query);

    /**
     * 重试失败的导出任务（按原报表/格式/期间创建新任务）。
     *
     * @param taskNo 任务编号
     * @return 新导出任务
     */
    ReportExportTaskView retry(String taskNo);

    /**
     * 代理下载导出文件。
     *
     * @param taskNo 任务编号
     * @return 下载载荷
     */
    ExportDownload download(String taskNo);

    /**
     * 导出文件下载载荷。
     *
     * @param content     文件字节流
     * @param fileName    文件名
     * @param contentType MIME 类型
     */
    record ExportDownload(byte[] content, String fileName, String contentType) {
    }
}
