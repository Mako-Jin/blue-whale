package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.erp.analytics.application.port.ReportFileStorePort;
import com.bluewhale.erp.analytics.application.service.ReportExportCleanupService;
import com.bluewhale.erp.analytics.domain.model.ReportExportTask;
import com.bluewhale.erp.analytics.domain.repository.ReportExportTaskRepository;
import com.bluewhale.erp.common.ReportExportProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 报表异步导出过期清理实现。
 *
 * <p>按保留天数扫描终态任务：先删除 whale-file 文件（逻辑删除，回收站保留期满后由文件服务
 * 物理清理），再物理删除任务记录。单条失败只告警并保留记录，下一轮重试；文件服务已不存在
 * （404）视为删除成功。</p>
 *
 * @author BlueWhale
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class ReportExportCleanupServiceImpl implements ReportExportCleanupService {

    private final ReportExportTaskRepository reportExportTaskRepository;

    private final ReportFileStorePort reportFileStorePort;

    private final ReportExportProperties reportExportProperties;

    @Override
    public int cleanupExpired() {
        long retentionDays = reportExportProperties.getRetentionDays();
        if (retentionDays <= 0) {
            log.debug("[ERP] 报表导出过期清理已关闭（retention-days<=0）");
            return 0;
        }
        LocalDateTime threshold = LocalDateTime.now().minusDays(retentionDays);
        List<ReportExportTask> expired = reportExportTaskRepository.listExpired(threshold,
                Math.max(reportExportProperties.getCleanupBatchSize(), 1));
        int purged = 0;
        for (ReportExportTask task : expired) {
            try {
                if (task.getFileId() != null) {
                    reportFileStorePort.delete(task.getFileId());
                }
                reportExportTaskRepository.deleteById(task.getId());
                purged++;
            } catch (RuntimeException exception) {
                log.warn("[ERP] 报表导出任务清理失败，保留待下次重试: taskNo={}, error={}",
                        task.getTaskNo(), exception.getMessage());
            }
        }
        if (purged > 0) {
            log.info("[ERP] 报表导出过期清理完成: purged={}, threshold={}", purged, threshold);
        }
        return purged;
    }
}
