package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.erp.analytics.application.port.ReportFileStorePort;
import com.bluewhale.erp.analytics.application.port.ReportPdfWriter;
import com.bluewhale.erp.analytics.application.port.ReportXlsxWriter;
import com.bluewhale.erp.analytics.application.service.ReportAppService;
import com.bluewhale.erp.analytics.application.view.CubeResultView;
import com.bluewhale.erp.analytics.domain.model.ReportExportFormat;
import com.bluewhale.erp.analytics.domain.model.ReportExportTask;
import com.bluewhale.erp.analytics.domain.repository.ReportExportTaskRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * 报表异步导出任务执行器（在导出线程池中运行）。
 *
 * <p>执行链路：置 RUNNING → 复用报表执行与渲染器生成字节流 → 上传 whale-file →
 * 回写 SUCCESS / FAILED。线程池线程没有请求上下文，进入时显式绑定事件携带的租户，
 * 结束时清理，保证仓储读写按租户隔离。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ReportExportTaskWorker {

    private final ReportExportTaskRepository reportExportTaskRepository;

    private final ReportAppService reportAppService;

    private final ReportXlsxWriter reportXlsxWriter;

    private final ReportPdfWriter reportPdfWriter;

    private final ReportFileStorePort reportFileStorePort;

    /**
     * 执行导出任务。
     *
     * @param taskNo      任务编号
     * @param tenantId    任务所属租户
     * @param requestedBy 发起人用户ID
     */
    public void run(String taskNo, long tenantId, Long requestedBy) {
        TenantContext.set(tenantId);
        try {
            ReportExportTask task = reportExportTaskRepository.findByTaskNo(taskNo).orElse(null);
            if (task == null) {
                log.warn("[ERP] 报表异步导出任务不存在，跳过: taskNo={}", taskNo);
                return;
            }
            task.markRunning();
            reportExportTaskRepository.update(task);
            CubeResultView cube = reportAppService.execute(task.getReportNo(),
                    task.getFromDate(), task.getToDate());
            byte[] content = task.getFormat() == ReportExportFormat.PDF
                    ? reportPdfWriter.writePdf(cube)
                    : reportXlsxWriter.writeXlsx(cube);
            int rowCount = cube.getRows() == null ? 0 : cube.getRows().size();
            String fileName = task.getTaskNo() + "." + task.getFormat().getExtension();
            Long fileId = reportFileStorePort.upload(content, fileName, requestedBy);
            task.markSuccess(fileId, fileName, (long) content.length, rowCount);
            reportExportTaskRepository.update(task);
            log.info("[ERP] 报表异步导出完成: taskNo={}, fileId={}, rows={}", taskNo, fileId, rowCount);
        } catch (RuntimeException exception) {
            log.warn("[ERP] 报表异步导出失败: taskNo={}, error={}", taskNo, exception.getMessage());
            markFailed(taskNo, exception.getMessage());
        } finally {
            TenantContext.clear();
        }
    }

    /**
     * 回写失败状态；回写本身失败只记日志，不向上抛。
     *
     * @param taskNo  任务编号
     * @param message 失败原因
     */
    private void markFailed(String taskNo, String message) {
        try {
            reportExportTaskRepository.findByTaskNo(taskNo).ifPresent(task -> {
                task.markFailed(message);
                reportExportTaskRepository.update(task);
            });
        } catch (RuntimeException exception) {
            log.warn("[ERP] 报表异步导出失败状态回写异常: taskNo={}, error={}",
                    taskNo, exception.getMessage());
        }
    }
}
