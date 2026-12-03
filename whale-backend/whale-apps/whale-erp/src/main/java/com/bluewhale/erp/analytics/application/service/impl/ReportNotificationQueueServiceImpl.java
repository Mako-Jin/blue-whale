package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.erp.analytics.application.event.ReportScheduleExecutedEvent;
import com.bluewhale.erp.analytics.application.service.ReportNotificationQueueService;
import com.bluewhale.erp.analytics.application.view.ReportNotifyTaskView;
import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;
import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportNotifyStatus;
import com.bluewhale.erp.analytics.domain.model.ReportNotifyTask;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;
import com.bluewhale.erp.analytics.domain.port.ReportNotificationPort;
import com.bluewhale.erp.analytics.domain.repository.ReportNotifyTaskRepository;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.PinyinSearchText;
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
        task.setTenantId(event.schedule().getTenantId() == null
                ? TenantContext.get() : event.schedule().getTenantId());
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

    @Override
    public PageResult<ReportNotifyTaskView> page(AnalyticsQuery query) {
        String status = normalizeStatus(query.getStatus());
        String channel = normalizeChannel(query.getChannel());
        String keyword = query.getKeyword() == null ? null : query.getKeyword().trim();
        long current = Math.max(query.getCurrent(), 1L);
        long size = Math.max(query.getSize(), 1L);
        long total = reportNotifyTaskRepository.countTasks(status, channel, keyword);
        return PageResult.of(reportNotifyTaskRepository.pageTasks(status, channel, keyword, current, size)
                .stream().map(this::toView).toList(), total, current, size);
    }

    @Override
    public ReportNotifyTaskView retry(Long id) {
        ReportNotifyTask task = reportNotifyTaskRepository.findById(id);
        if (task == null) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_TASK_NOT_FOUND, "通知任务不存在");
        }
        if (!properties.isEnabled()) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_TASK_STATE_INVALID, "报表通知已关闭，无法重投");
        }
        if (task.getStatus() != ReportNotifyStatus.FAILED) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_TASK_STATE_INVALID, "仅失败的通知任务可重投");
        }
        task.setStatus(ReportNotifyStatus.PENDING);
        task.setAttemptCount(0);
        task.setNextRetryTime(LocalDateTime.now()
                .plusSeconds(Math.max(properties.getRetry().getDispatchGraceSeconds(), 0L)));
        reportNotifyTaskRepository.update(task);
        dispatch(task);
        return toView(task);
    }

    @Override
    public int cleanupExpired() {
        long retentionDays = properties.getRetry().getRetentionDays();
        if (retentionDays <= 0) {
            return 0;
        }
        List<ReportNotifyTask> expired = reportNotifyTaskRepository.listTerminalBefore(
                LocalDateTime.now().minusDays(retentionDays),
                Math.max(properties.getRetry().getCleanupBatchSize(), 1));
        int purged = 0;
        for (ReportNotifyTask task : expired) {
            try {
                reportNotifyTaskRepository.deleteById(task.getId());
                purged++;
            } catch (RuntimeException exception) {
                log.warn("[ERP] 报表通知任务清理失败，保留待下轮: id={}, error={}",
                        task.getId(), exception.getMessage());
            }
        }
        if (purged > 0) {
            log.info("[ERP] 报表通知终态任务清理完成: purged={}", purged);
        }
        return purged;
    }

    @Override
    public int backfillPinyin() {
        int batchSize = Math.max(properties.getRetry().getPinyinBackfillBatchSize(), 1);
        int maxBatches = properties.getRetry().getPinyinBackfillMaxBatches();
        boolean unlimited = maxBatches <= 0;
        int updated = 0;
        for (int round = 0; unlimited || round < maxBatches; round++) {
            List<ReportNotifyTask> missing = reportNotifyTaskRepository.listMissingPinyin(batchSize);
            if (missing.isEmpty()) {
                break;
            }
            for (ReportNotifyTask task : missing) {
                try {
                    reportNotifyTaskRepository.updatePinyin(task.getId(),
                            PinyinSearchText.toSearchText(task.getScheduleName()),
                            PinyinSearchText.toSearchText(task.getReportName()),
                            PinyinSearchText.toSearchText(task.getRecipients()));
                    updated++;
                } catch (RuntimeException exception) {
                    log.warn("[ERP] 通知任务拼音回填失败，保留待下轮: id={}, error={}",
                            task.getId(), exception.getMessage());
                }
            }
            if (missing.size() < batchSize) {
                break;
            }
        }
        if (updated > 0) {
            log.info("[ERP] 通知任务拼音回填完成: updated={}", updated);
        }
        return updated;
    }

    /**
     * 投递一条任务：成功置 SUCCESS，失败按退避重排或置 FAILED。
     *
     * <p>重试线程没有请求上下文，投递前按任务快照还原租户，结束后恢复原值，
     * 避免跨租户发送通知或把消息写进默认租户。</p>
     *
     * @param task 通知任务
     */
    private void dispatch(ReportNotifyTask task) {
        Long previousTenant = TenantContext.get();
        boolean switched = task.getTenantId() != null && !task.getTenantId().equals(previousTenant);
        if (switched) {
            TenantContext.set(task.getTenantId());
        }
        try {
            doDispatch(task);
        } finally {
            if (switched) {
                TenantContext.set(previousTenant);
            }
        }
    }

    /**
     * 执行一次投递并按结果更新任务状态。
     *
     * @param task 通知任务
     */
    private void doDispatch(ReportNotifyTask task) {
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
     * 校验并规范化状态过滤值。
     *
     * @param status 状态文本
     * @return 枚举名；空表示不过滤
     */
    private String normalizeStatus(String status) {
        if (status == null || status.isBlank()) {
            return null;
        }
        return ReportNotifyStatus.from(status).name();
    }

    /**
     * 校验并规范化渠道过滤值。
     *
     * @param channel 渠道文本
     * @return 渠道编码；空表示不过滤
     */
    private String normalizeChannel(String channel) {
        if (channel == null || channel.isBlank()) {
            return null;
        }
        String normalized = channel.trim().toUpperCase();
        if (!"INTERNAL".equals(normalized) && !"EMAIL".equals(normalized) && !"MESSAGE".equals(normalized)) {
            throw ErpErrorCode.exception(ErpErrorCode.ANALYTICS_INVALID, "通知渠道非法：" + channel);
        }
        return normalized;
    }

    /**
     * 领域模型转视图。
     *
     * @param task 通知任务
     * @return 视图
     */
    private ReportNotifyTaskView toView(ReportNotifyTask task) {
        ReportNotifyTaskView view = new ReportNotifyTaskView();
        view.setId(task.getId());
        view.setScheduleNo(task.getScheduleNo());
        view.setScheduleName(task.getScheduleName());
        view.setReportNo(task.getReportNo());
        view.setReportName(task.getReportName());
        view.setChannel(task.getChannel());
        view.setRecipients(task.getRecipients());
        view.setRunTime(task.getRunTime());
        view.setStatus(task.getStatus() == null ? null : task.getStatus().name());
        view.setAttemptCount(task.getAttemptCount());
        view.setNextRetryTime(task.getNextRetryTime());
        view.setLastError(task.getLastError());
        view.setCreateTime(task.getCreateTime());
        return view;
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
