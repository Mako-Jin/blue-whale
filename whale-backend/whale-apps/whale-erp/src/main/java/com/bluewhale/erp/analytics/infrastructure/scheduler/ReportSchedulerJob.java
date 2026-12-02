package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 报表计划本地调度器。
 *
 * <p>按固定间隔扫描到期未执行的启用计划并顺延执行时间；默认关闭，
 * 通过 {@code erp.analytics.report-scheduler.enabled=true} 开启。
 * 多实例部署时经 {@link ReportScheduleLockRunner} 的 Redisson 锁互斥：抢锁失败的实例
 * 仅记 debug 日志并跳过本轮，不产生错误堆栈。外部推送渠道（EMAIL/MESSAGE）仍由 whale-message 负责。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "erp.analytics.report-scheduler.enabled", havingValue = "true")
public class ReportSchedulerJob {

    private final ReportScheduleLockRunner reportScheduleLockRunner;

    /**
     * 执行到期报表计划。
     */
    @Scheduled(fixedDelayString = "${erp.analytics.report-scheduler.fixed-delay-ms:60000}")
    public void runDueSchedules() {
        try {
            int executed = reportScheduleLockRunner.runDueSchedules();
            if (executed > 0) {
                log.info("[ERP] 报表计划调度完成: executed={}", executed);
            }
        } catch (BizException exception) {
            if (exception.getCode() == ErrorCode.LOCK_ACQUIRE_FAILED.getCode()) {
                log.debug("[ERP] 报表计划调度锁被其他实例持有，跳过本轮");
                return;
            }
            throw exception;
        }
    }
}
