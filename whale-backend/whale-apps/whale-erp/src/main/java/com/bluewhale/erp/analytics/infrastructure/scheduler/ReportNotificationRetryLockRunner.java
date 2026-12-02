package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.lock.annotation.DistributedLock;
import com.bluewhale.erp.analytics.application.service.ReportNotificationQueueService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 报表计划通知重试分布式锁边界（多实例互斥）。
 *
 * <p>锁租期 300s；抢锁失败的实例按 {@code waitTime=0} 立即返回，由调用方跳过本轮。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ReportNotificationRetryLockRunner {

    /** 锁业务标识 */
    private static final String LOCK_BIZ = "erp:report:notify:retry";

    /** 锁租期（秒） */
    private static final long LEASE_SECONDS = 300L;

    private final ReportNotificationQueueService reportNotificationQueueService;

    /**
     * 持锁投递到期通知任务。
     *
     * @return 本轮处理的任务数
     */
    @DistributedLock(biz = LOCK_BIZ, waitTime = 0, leaseTime = LEASE_SECONDS)
    public int dispatchDue() {
        return reportNotificationQueueService.dispatchDue();
    }
}
