package com.bluewhale.erp.analytics.application.listener;

import com.bluewhale.erp.analytics.application.event.ReportScheduleExecutedEvent;
import com.bluewhale.erp.analytics.application.service.ReportNotificationQueueService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * 报表计划执行通知监听器。
 *
 * <p>在事务提交后把通知写入重试队列并立即尝试一次投递，避免把出站 HTTP 放进事务边界；
 * 调度器批量执行没有事务时（{@code fallbackExecution = true}）立即触发。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ReportScheduleExecutedListener {

    private final ReportNotificationQueueService reportNotificationQueueService;

    /**
     * 处理计划执行完成事件。
     *
     * @param event 计划执行事件
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onExecuted(ReportScheduleExecutedEvent event) {
        reportNotificationQueueService.enqueue(event);
    }
}
