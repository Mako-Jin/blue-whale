package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.lock.annotation.DistributedLock;
import com.bluewhale.erp.analytics.application.service.ReportExportCleanupService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 报表导出过期清理分布式锁边界（多实例互斥）。
 *
 * <p>锁租期 600s；抢锁失败的实例按 {@code waitTime=0} 立即返回，由调用方跳过本轮。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ReportExportCleanupLockRunner {

    /** 锁业务标识 */
    private static final String LOCK_BIZ = "erp:report:export:cleanup";

    /** 锁租期（秒） */
    private static final long LEASE_SECONDS = 600L;

    private final ReportExportCleanupService reportExportCleanupService;

    /**
     * 持锁执行过期清理。
     *
     * @return 成功清理的任务数
     */
    @DistributedLock(biz = LOCK_BIZ, waitTime = 0, leaseTime = LEASE_SECONDS)
    public int cleanupExpired() {
        return reportExportCleanupService.cleanupExpired();
    }
}
