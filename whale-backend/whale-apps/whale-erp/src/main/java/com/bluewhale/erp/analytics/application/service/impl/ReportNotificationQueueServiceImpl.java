package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.erp.analytics.application.event.ReportScheduleExecutedEvent;
import com.bluewhale.erp.analytics.application.service.ReportNotificationQueueService;
import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportNotifyStatus;
import com.bluewhale.erp.analytics.domain.model.ReportNotifyTask;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;
import com.bluewhale.erp.analytics.domain.port.ReportNotificationPort;
import com.bluewhale.erp.analytics.domain.repository.ReportNotifyTaskRepository;
import com.bluewhale.erp.common.ReportNotifyProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 报表计划通知重试队列实现。
 *
 * <p>投递语义：{@link ReportNotificationPort#notifyExecuted} 返回 {@code true}
 * 表示投递成功或无需投递（关闭/无效渠道），返回 {@code false} 或抛异常表示可重试失败。</p>
 *
 * <p>每次失败按 {@code baseDelaySeconds * 2^(n-1)} 退避（封顶 {@code maxDelaySeconds}），
 * 达到 {@code maxAttempts} 后置为 {@link ReportNotifyStatus#FAILED} 并停止重试。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReportNotificationQueueServiceImpl implements ReportNotificationQueueService {

    private final ReportNotifyTaskRepository reportNotifyTaskRepository;

    private final ReportNotificationPort reportNotificationPort;

    private final ReportNotifyProperties properties;

    @Override
    public void enqueue(ReportScheduleExecutedEvent event) {
        if (!properties.isEnabled()) {
            return;
        }
        ReportNotifyTask task = new ReportNotifyTask();
        task.setScheduleNo(event.schedule().getScheduleNo());
        task.setScheduleName(event.schedule().getScheduleName());
        task.setReportNo(event.report().getReportNo());
        task.setReportName(event.report().getReportName());
        task.setChannel(event.schedule().getChannel());
        task.setRecipients(event.schedule().getRecipients());
        task.setRunTime(event.runTime());
        task.setStatus(ReportNotifyStatus.PENDING);
        task.setAttemptCount(0);
        task.setNextRetryTime(LocalDateTime.now()
                .plusSeconds(Math.max(properties.getRetry().getDispatchGraceSeconds(), 0L)));
        reportNotifyTaskRepository.insert(task);
        dispatch(task);
    }

    @Override
    public int dispatchDue() {
        List<ReportNotifyTask> due = reportNotifyTaskRepository.listDue(
                LocalDateTime.now(), Math.max(properties.getRetry().getBatchSize(), 1));
        due.forEach(this::dispatch);
        return due.size();
    }

    /**
     * 投递一条任务：成功置 SUCCESS，失败按退避重排或置 FAILED。
     *
     * @param task 通知任务
     */
    private void dispatch(ReportNotifyTask task) {
        boolean delivered;
        String error = null;
        try {
            delivered = reportNotificationPort.notifyExecuted(
                    toSchedule(task), toReport(task), task.getRunTime());
        } catch (RuntimeException exception) {
            delivered = false;
            error = exception.getMessage();
        }
        if (delivered) {
            task.markSuccess();
            reportNotifyTaskRepository.update(task);
            return;
        }
        int attempt = (task.getAttemptCount() == null ? 0 : task.getAttemptCount()) + 1;
        boolean exhausted = attempt >= Math.max(properties.getRetry().getMaxAttempts(), 1);
        task.markAttemptFailed(error == null ? "消息服务返回失败" : error,
                LocalDateTime.now().plusSeconds(backoffSeconds(attempt)), exhausted);
        reportNotifyTaskRepository.update(task);
        if (exhausted) {
            log.warn("[ERP] 报表计划通知重试耗尽: scheduleNo={}, runTime={}, attempts={}, error={}",
                    task.getScheduleNo(), task.getRunTime(), task.getAttemptCount(), task.getLastError());
        } else {
            log.warn("[ERP] 报表计划通知投递失败，等待重试: scheduleNo={}, attempt={}, nextRetryTime={}, error={}",
                    task.getScheduleNo(), task.getAttemptCount(), task.getNextRetryTime(), task.getLastError());
        }
    }

    /**
     * 计算第 n 次失败后的退避秒数（base * 2^(n-1)，封顶）。
     *
     * @param attempt 已失败次数（从 1 开始）
     * @return 退避秒数
     */
    private long backoffSeconds(int attempt) {
        long base = Math.max(properties.getRetry().getBaseDelaySeconds(), 1L);
        long max = Math.max(properties.getRetry().getMaxDelaySeconds(), base);
        int shift = Math.min(Math.max(attempt - 1, 0), 20);
        long delay = base << shift;
        return delay <= 0 ? max : Math.min(delay, max);
    }

    /**
     * 由任务快照还原计划（仅重试所需字段）。
     *
     * @param task 通知任务
     * @return 计划
     */
    private ReportSchedule toSchedule(ReportNotifyTask task) {
        ReportSchedule schedule = new ReportSchedule();
        schedule.setScheduleNo(task.getScheduleNo());
        schedule.setScheduleName(task.getScheduleName());
        schedule.setChannel(task.getChannel());
        schedule.setRecipients(task.getRecipients());
        return schedule;
    }

    /**
     * 由任务快照还原报表定义（仅重试所需字段）。
     *
     * @param task 通知任务
     * @return 报表定义
     */
    private ReportDefinition toReport(ReportNotifyTask task) {
        ReportDefinition report = new ReportDefinition();
        report.setReportNo(task.getReportNo());
        report.setReportName(task.getReportName());
        return report;
    }
}
