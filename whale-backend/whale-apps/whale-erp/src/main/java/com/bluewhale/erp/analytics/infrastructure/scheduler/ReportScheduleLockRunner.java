package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.lock.annotation.DistributedLock;
import com.bluewhale.erp.analytics.application.service.ReportAppService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * 报表计划调度分布式锁边界。
 *
 * <p>把「扫描并执行到期计划」包在 Redisson 锁内：多实例部署时同一时刻只有一个实例执行，
 * 抢锁失败的实例按 {@code waitTime=0} 立即返回（快速失败），由调用方跳过本轮。
 * 锁租期 600s（显式租期不启用看门狗续期），覆盖单轮「逐个计划执行 + 通知推送」的耗时上限；
 * 实例异常退出后最多 600s 自动释放，避免永久占用。</p>
 *
 * <p>锁 Key 由 {@code TenantKeys} 生成；调度线程无租户上下文，租户段回落 {@code 0}，
 * 因此各实例使用同一把全局锁。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ReportScheduleLockRunner {

    /** 锁业务标识 */
    private static final String LOCK_BIZ = "erp:report:scheduler";

    /** 锁租期（秒） */
    private static final long LEASE_SECONDS = 600L;

    private final ReportAppService reportAppService;

    /**
     * 持锁执行到期报表计划。
     *
     * @return 成功执行的计划数
     */
    @DistributedLock(biz = LOCK_BIZ, waitTime = 0, leaseTime = LEASE_SECONDS)
    public int runDueSchedules() {
        return reportAppService.runDueSchedules();
    }
}
