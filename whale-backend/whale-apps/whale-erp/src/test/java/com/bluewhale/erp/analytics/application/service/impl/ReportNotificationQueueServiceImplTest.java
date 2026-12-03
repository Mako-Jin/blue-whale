package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.erp.analytics.application.event.ReportScheduleExecutedEvent;
import com.bluewhale.erp.analytics.application.view.ReportNotifyTaskView;
import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;
import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportNotifyStatus;
import com.bluewhale.erp.analytics.domain.model.ReportNotifyTask;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;
import com.bluewhale.erp.analytics.domain.port.ReportNotificationPort;
import com.bluewhale.erp.analytics.domain.repository.ReportNotifyTaskRepository;
import com.bluewhale.erp.common.ReportNotifyProperties;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ReportNotificationQueueServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class ReportNotificationQueueServiceImplTest {

    private final ReportNotifyTaskRepository repository = mock(ReportNotifyTaskRepository.class);

    private final ReportNotificationPort notificationPort = mock(ReportNotificationPort.class);

    private final ReportNotifyProperties properties = new ReportNotifyProperties();

    private final ReportNotificationQueueServiceImpl service =
            new ReportNotificationQueueServiceImpl(repository, notificationPort, properties);

    @AfterEach
    void clearTenantContext() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("入队并立即投递成功标记 SUCCESS")
    void shouldMarkSuccessAfterImmediateDelivery() {
        when(notificationPort.notifyExecuted(any(), any(), any())).thenReturn(true);

        service.enqueue(event());

        ArgumentCaptor<ReportNotifyTask> captor = ArgumentCaptor.forClass(ReportNotifyTask.class);
        verify(repository).insert(captor.capture());
        ReportNotifyTask inserted = captor.getValue();
        assertEquals("SCH-001", inserted.getScheduleNo());
        assertEquals("RPT-001", inserted.getReportNo());
        assertEquals("INTERNAL", inserted.getChannel());
        verify(repository).update(inserted);
        assertEquals(ReportNotifyStatus.SUCCESS, inserted.getStatus());
        assertNull(inserted.getNextRetryTime());
    }

    @Test
    @DisplayName("首次投递失败按退避重排并保留 PENDING")
    void shouldScheduleRetryWhenDeliveryFails() {
        when(notificationPort.notifyExecuted(any(), any(), any())).thenReturn(false);
        LocalDateTime before = LocalDateTime.now();

        service.enqueue(event());

        ArgumentCaptor<ReportNotifyTask> captor = ArgumentCaptor.forClass(ReportNotifyTask.class);
        verify(repository).update(captor.capture());
        ReportNotifyTask retried = captor.getValue();
        assertEquals(ReportNotifyStatus.PENDING, retried.getStatus());
        assertEquals(1, retried.getAttemptCount());
        assertEquals("消息服务返回失败", retried.getLastError());
        assertNotNull(retried.getNextRetryTime());
        assertTrue(retried.getNextRetryTime().isAfter(before.plusSeconds(29)));
    }

    @Test
    @DisplayName("重试次数耗尽置 FAILED 并停止重排")
    void shouldMarkFailedWhenAttemptsExhausted() {
        properties.getRetry().setMaxAttempts(2);
        when(notificationPort.notifyExecuted(any(), any(), any())).thenReturn(false);
        ReportNotifyTask task = new ReportNotifyTask();
        task.setId(9L);
        task.setScheduleNo("SCH-001");
        task.setReportNo("RPT-001");
        task.setChannel("EMAIL");
        task.setRecipients("a@b.com");
        task.setRunTime(LocalDateTime.of(2026, 12, 2, 8, 0));
        task.setStatus(ReportNotifyStatus.PENDING);
        task.setAttemptCount(1);
        when(repository.listDue(any(LocalDateTime.class), anyInt())).thenReturn(List.of(task));

        int dispatched = service.dispatchDue();

        assertEquals(1, dispatched);
        assertEquals(ReportNotifyStatus.FAILED, task.getStatus());
        assertEquals(2, task.getAttemptCount());
        assertNull(task.getNextRetryTime());
    }

    @Test
    @DisplayName("扫描到期任务并投递成功")
    void shouldDispatchDueTasks() {
        ReportNotifyTask task = new ReportNotifyTask();
        task.setId(10L);
        task.setScheduleNo("SCH-002");
        task.setReportNo("RPT-002");
        task.setChannel("INTERNAL");
        task.setRecipients("100");
        task.setRunTime(LocalDateTime.of(2026, 12, 2, 9, 0));
        task.setStatus(ReportNotifyStatus.PENDING);
        task.setAttemptCount(1);
        when(repository.listDue(any(LocalDateTime.class), eq(50))).thenReturn(List.of(task));
        when(notificationPort.notifyExecuted(any(), any(), any())).thenReturn(true);

        int dispatched = service.dispatchDue();

        assertEquals(1, dispatched);
        assertEquals(ReportNotifyStatus.SUCCESS, task.getStatus());
        verify(repository).update(task);
    }

    @Test
    @DisplayName("后台重试按任务租户投递并在结束后恢复上下文")
    void shouldDispatchWithTaskTenantAndRestoreContext() {
        ReportNotifyTask task = new ReportNotifyTask();
        task.setId(13L);
        task.setTenantId(2L);
        task.setScheduleNo("SCH-T2");
        task.setReportNo("RPT-T2");
        task.setChannel("INTERNAL");
        task.setRecipients("200");
        task.setRunTime(LocalDateTime.of(2026, 12, 3, 9, 0));
        task.setStatus(ReportNotifyStatus.PENDING);
        task.setAttemptCount(0);
        when(repository.listDue(any(LocalDateTime.class), anyInt())).thenReturn(List.of(task));
        AtomicReference<Long> tenantSeen = new AtomicReference<>();
        when(notificationPort.notifyExecuted(any(), any(), any())).thenAnswer(invocation -> {
            tenantSeen.set(TenantContext.get());
            return true;
        });

        TenantContext.clear();
        service.dispatchDue();

        assertEquals(Long.valueOf(2L), tenantSeen.get());
        assertNull(TenantContext.get());
    }

    @Test
    @DisplayName("入队把计划快照中的租户写入任务")
    void shouldCaptureScheduleTenantWhenEnqueue() {
        when(notificationPort.notifyExecuted(any(), any(), any())).thenReturn(true);
        ReportSchedule schedule = new ReportSchedule();
        schedule.setTenantId(3L);
        schedule.setScheduleNo("SCH-T3");
        schedule.setScheduleName("租户计划");
        schedule.setChannel("INTERNAL");
        schedule.setRecipients("300");
        ReportDefinition report = new ReportDefinition();
        report.setReportNo("RPT-T3");
        report.setReportName("租户报表");

        service.enqueue(new ReportScheduleExecutedEvent(
                schedule, report, LocalDateTime.of(2026, 12, 3, 10, 0)));

        ArgumentCaptor<ReportNotifyTask> captor = ArgumentCaptor.forClass(ReportNotifyTask.class);
        verify(repository).insert(captor.capture());
        assertEquals(Long.valueOf(3L), captor.getValue().getTenantId());
    }

    @Test
    @DisplayName("通知开关关闭时不写任务")
    void shouldSkipWhenNotificationDisabled() {
        properties.setEnabled(false);

        service.enqueue(event());

        verify(repository, never()).insert(any());
        verify(notificationPort, never()).notifyExecuted(any(), any(), any());
    }

    @Test
    @DisplayName("人工重投失败任务：重置次数并立即投递")
    void shouldRetryFailedTask() {
        ReportNotifyTask task = new ReportNotifyTask();
        task.setId(7L);
        task.setScheduleNo("SCH-003");
        task.setReportNo("RPT-003");
        task.setChannel("INTERNAL");
        task.setRecipients("100");
        task.setRunTime(LocalDateTime.of(2026, 12, 2, 7, 0));
        task.setStatus(ReportNotifyStatus.FAILED);
        task.setAttemptCount(5);
        when(repository.findById(7L)).thenReturn(task);
        when(notificationPort.notifyExecuted(any(), any(), any())).thenReturn(true);

        ReportNotifyTaskView view = service.retry(7L);

        assertEquals("SUCCESS", view.getStatus());
        assertEquals(0, view.getAttemptCount());
        verify(repository, times(2)).update(task);
    }

    @Test
    @DisplayName("非失败任务不允许人工重投")
    void shouldRejectRetryWhenTaskNotFailed() {
        ReportNotifyTask task = new ReportNotifyTask();
        task.setId(8L);
        task.setStatus(ReportNotifyStatus.SUCCESS);
        when(repository.findById(8L)).thenReturn(task);

        assertThrows(BizException.class, () -> service.retry(8L));
        verify(notificationPort, never()).notifyExecuted(any(), any(), any());
    }

    @Test
    @DisplayName("清理超过保留期的终态任务")
    void shouldCleanupExpiredTerminalTasks() {
        ReportNotifyTask success = new ReportNotifyTask();
        success.setId(11L);
        ReportNotifyTask failed = new ReportNotifyTask();
        failed.setId(12L);
        when(repository.listTerminalBefore(any(LocalDateTime.class), eq(200)))
                .thenReturn(List.of(success, failed));

        int purged = service.cleanupExpired();

        assertEquals(2, purged);
        verify(repository).deleteById(11L);
        verify(repository).deleteById(12L);
    }

    @Test
    @DisplayName("保留天数非正数时关闭通知任务清理")
    void shouldSkipCleanupWhenRetentionDisabled() {
        properties.getRetry().setRetentionDays(0);

        int purged = service.cleanupExpired();

        assertEquals(0, purged);
        verify(repository, never()).listTerminalBefore(any(LocalDateTime.class), anyInt());
    }

    @Test
    @DisplayName("分页按状态/渠道/关键字归一化后查询")
    void shouldNormalizeFiltersWhenPaging() {
        AnalyticsQuery query = new AnalyticsQuery();
        query.setStatus("failed");
        query.setChannel("email");
        query.setKeyword(" SCH-001 ");
        when(repository.countTasks("FAILED", "EMAIL", "SCH-001")).thenReturn(0L);
        when(repository.pageTasks("FAILED", "EMAIL", "SCH-001", 1L, 10L)).thenReturn(List.of());

        PageResult<ReportNotifyTaskView> page = service.page(query);

        assertEquals(0, page.getTotal());
        assertTrue(page.getRecords().isEmpty());
    }

    @Test
    @DisplayName("非法通知渠道返回业务异常")
    void shouldRejectInvalidChannel() {
        AnalyticsQuery query = new AnalyticsQuery();
        query.setChannel("SMS");

        assertThrows(BizException.class, () -> service.page(query));
        verify(repository, never()).pageTasks(any(), any(), any(), anyLong(), anyLong());
    }

    /**
     * 构造计划执行事件。
     *
     * @return 事件
     */
    @Test
    @DisplayName("拼音回填按批处理缺失任务并写入检索串")
    void shouldBackfillPinyinInBatches() {
        ReportNotifyTask task = new ReportNotifyTask();
        task.setId(9L);
        task.setScheduleName("销售日报");
        when(repository.listMissingPinyin(2)).thenReturn(List.of(task), List.of());
        when(repository.updatePinyin(9L, "xiao shou ri bao xsrb", null, null)).thenReturn(1);
        properties.getRetry().setPinyinBackfillBatchSize(2);

        assertEquals(1, service.backfillPinyin());
        verify(repository).updatePinyin(9L, "xiao shou ri bao xsrb", null, null);
    }

    @Test
    @DisplayName("拼音回填 maxBatches<=0 时一次跑完")
    void shouldBackfillAllWhenUnlimited() {
        ReportNotifyTask first = pinyinTask(1L, "销售日报");
        ReportNotifyTask second = pinyinTask(2L, "库存周报");
        ReportNotifyTask third = pinyinTask(3L, "采购月报");
        properties.getRetry().setPinyinBackfillBatchSize(2);
        properties.getRetry().setPinyinBackfillMaxBatches(0);
        when(repository.listMissingPinyin(2)).thenReturn(List.of(first, second), List.of(third));
        when(repository.updatePinyin(anyLong(), any(), any(), any())).thenReturn(1);

        assertEquals(3, service.backfillPinyin());
        verify(repository, times(2)).listMissingPinyin(2);
    }

    /**
     * 构造待回填任务。
     *
     * @param id           任务ID
     * @param scheduleName 计划名称
     * @return 通知任务
     */
    private ReportNotifyTask pinyinTask(Long id, String scheduleName) {
        ReportNotifyTask task = new ReportNotifyTask();
        task.setId(id);
        task.setScheduleName(scheduleName);
        return task;
    }

    private ReportScheduleExecutedEvent event() {
        ReportSchedule schedule = new ReportSchedule();
        schedule.setScheduleNo("SCH-001");
        schedule.setScheduleName("日报");
        schedule.setChannel("INTERNAL");
        schedule.setRecipients("100,101");
        ReportDefinition report = new ReportDefinition();
        report.setReportNo("RPT-001");
        report.setReportName("销售日报");
        return new ReportScheduleExecutedEvent(schedule, report, LocalDateTime.of(2026, 12, 2, 8, 0));
    }
}
