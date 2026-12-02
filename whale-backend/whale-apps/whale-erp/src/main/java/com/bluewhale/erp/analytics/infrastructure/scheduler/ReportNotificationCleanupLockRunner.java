package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.lock.annotation.DistributedLock;
import com.bluewhale.erp.analytics.application.service.ReportNotificationQueueService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 报表通知终态任务清理分布式锁边界（多实例互斥）。
 *
 * <p>锁租期 600s；抢锁失败的实例按 {@code waitTime=0} 立即返回，由调用方跳过本轮。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ReportNotificationCleanupLockRunner {

    /** 锁业务标识 */
    private static final String LOCK_BIZ = "erp:report:notify:cleanup";

    /** 锁租期（秒） */
    private static final long LEASE_SECONDS = 600L;

    private final ReportNotificationQueueService reportNotificationQueueService;

    /**
     * 持锁清理终态通知任务。
     *
     * @return 清理条数
     */
    @DistributedLock(biz = LOCK_BIZ, waitTime = 0, leaseTime = LEASE_SECONDS)
    public int cleanupExpired() {
        return reportNotificationQueueService.cleanupExpired();
    }
}
