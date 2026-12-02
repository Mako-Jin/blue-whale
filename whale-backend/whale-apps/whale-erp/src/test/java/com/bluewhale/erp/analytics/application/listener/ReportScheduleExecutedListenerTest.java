package com.bluewhale.erp.analytics.application.listener;

import com.bluewhale.erp.analytics.application.event.ReportScheduleExecutedEvent;
import com.bluewhale.erp.analytics.application.service.ReportNotificationQueueService;
import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

/**
 * {@link ReportScheduleExecutedListener} 单元测试。
 *
 * @author BlueWhale
 */
class ReportScheduleExecutedListenerTest {

    private final ReportNotificationQueueService reportNotificationQueueService =
            mock(ReportNotificationQueueService.class);

    private final ReportScheduleExecutedListener listener =
            new ReportScheduleExecutedListener(reportNotificationQueueService);

    @Test
    @DisplayName("计划执行事件转入通知重试队列")
    void shouldDelegateToNotificationQueue() {
        ReportSchedule schedule = new ReportSchedule();
        schedule.setScheduleNo("SCH-001");
        schedule.setChannel("INTERNAL");
        ReportDefinition report = new ReportDefinition();
        report.setReportNo("RPT-001");
        LocalDateTime runTime = LocalDateTime.of(2026, 12, 2, 8, 0);
        ReportScheduleExecutedEvent event = new ReportScheduleExecutedEvent(schedule, report, runTime);

        listener.onExecuted(event);

        verify(reportNotificationQueueService).enqueue(event);
    }
}
