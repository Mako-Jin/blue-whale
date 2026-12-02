package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 报表导出过期清理任务。
 *
 * <p>默认每天 03:30 执行（{@code whale.erp.report-export.cleanup-cron}），
 * 多实例经 {@link ReportExportCleanupLockRunner} 的 Redisson 锁互斥；
 * 可通过 {@code whale.erp.report-export.cleanup-enabled=false} 关闭。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "whale.erp.report-export.cleanup-enabled", havingValue = "true",
        matchIfMissing = true)
public class ReportExportCleanupJob {

    private final ReportExportCleanupLockRunner reportExportCleanupLockRunner;

    /**
     * 清理过期导出任务与文件。
     */
    @Scheduled(cron = "${whale.erp.report-export.cleanup-cron:0 30 3 * * *}")
    public void cleanupExpired() {
        try {
            int purged = reportExportCleanupLockRunner.cleanupExpired();
            if (purged > 0) {
                log.info("[ERP] 报表导出过期清理任务完成: purged={}", purged);
            }
        } catch (BizException exception) {
            if (exception.getCode() == ErrorCode.LOCK_ACQUIRE_FAILED.getCode()) {
                log.debug("[ERP] 报表导出清理锁被其他实例持有，跳过本轮");
                return;
            }
            throw exception;
        }
    }
}
