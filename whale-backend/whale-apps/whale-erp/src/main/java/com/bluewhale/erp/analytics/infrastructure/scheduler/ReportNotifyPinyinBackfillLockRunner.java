package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.lock.annotation.DistributedLock;
import com.bluewhale.erp.analytics.application.service.ReportNotificationQueueService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 通知任务拼音检索列回填分布式锁边界（多实例互斥）。
 *
 * <p>锁租期 600s；抢锁失败的实例按 {@code waitTime=0} 立即返回，由调用方跳过本轮。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ReportNotifyPinyinBackfillLockRunner {

    /** 锁业务标识 */
    private static final String LOCK_BIZ = "erp:report:notify:pinyin-backfill";

    /** 锁租期（秒） */
    private static final long LEASE_SECONDS = 600L;

    private final ReportNotificationQueueService reportNotificationQueueService;

    /**
     * 持锁回填存量任务拼音列。
     *
     * @return 回填条数
     */
    @DistributedLock(biz = LOCK_BIZ, waitTime = 0, leaseTime = LEASE_SECONDS)
    public int backfillPinyin() {
        return reportNotificationQueueService.backfillPinyin();
    }
}
