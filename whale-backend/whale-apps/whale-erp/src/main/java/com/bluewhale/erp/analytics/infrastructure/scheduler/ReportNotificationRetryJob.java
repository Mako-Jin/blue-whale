package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 报表计划通知重试任务。
 *
 * <p>默认每 30 秒扫描一次到期任务（{@code whale.erp.message.retry.fixed-delay-ms}），
 * 多实例经 {@link ReportNotificationRetryLockRunner} 的 Redisson 锁互斥；
 * 通知关闭时整体不装配（{@code whale.erp.message.enabled=false}）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "whale.erp.message.enabled", havingValue = "true", matchIfMissing = true)
public class ReportNotificationRetryJob {

    private final ReportNotificationRetryLockRunner reportNotificationRetryLockRunner;

    /**
     * 投递到期的计划通知任务。
     */
    @Scheduled(fixedDelayString = "${whale.erp.message.retry.fixed-delay-ms:30000}",
            initialDelayString = "${whale.erp.message.retry.initial-delay-ms:20000}")
    public void dispatchDue() {
        try {
            int dispatched = reportNotificationRetryLockRunner.dispatchDue();
            if (dispatched > 0) {
                log.debug("[ERP] 报表计划通知重试轮次完成: dispatched={}", dispatched);
            }
        } catch (BizException exception) {
            if (exception.getCode() == ErrorCode.LOCK_ACQUIRE_FAILED.getCode()) {
                log.debug("[ERP] 报表计划通知重试锁被其他实例持有，跳过本轮");
                return;
            }
            throw exception;
        }
    }
}
