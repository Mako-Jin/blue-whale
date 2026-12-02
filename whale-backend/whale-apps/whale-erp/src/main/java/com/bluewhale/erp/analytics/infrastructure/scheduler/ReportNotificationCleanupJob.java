package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 报表通知终态任务清理任务。
 *
 * <p>默认每天 03:40 清理超过保留期（{@code whale.erp.message.retry.retention-days}，默认 30 天）
 * 的 SUCCESS / FAILED 任务；多实例经 {@link ReportNotificationCleanupLockRunner} 的 Redisson 锁互斥；
 * 可通过 {@code whale.erp.message.retry.cleanup-enabled=false} 关闭。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "whale.erp.message.retry.cleanup-enabled", havingValue = "true",
        matchIfMissing = true)
public class ReportNotificationCleanupJob {

    private final ReportNotificationCleanupLockRunner reportNotificationCleanupLockRunner;

    /**
     * 清理过期通知任务。
     */
    @Scheduled(cron = "${whale.erp.message.retry.cleanup-cron:0 40 3 * * *}")
    public void cleanupExpired() {
        try {
            int purged = reportNotificationCleanupLockRunner.cleanupExpired();
            if (purged > 0) {
                log.info("[ERP] 报表通知任务清理任务完成: purged={}", purged);
            }
        } catch (BizException exception) {
            if (exception.getCode() == ErrorCode.LOCK_ACQUIRE_FAILED.getCode()) {
                log.debug("[ERP] 报表通知清理锁被其他实例持有，跳过本轮");
                return;
            }
            throw exception;
        }
    }
}
