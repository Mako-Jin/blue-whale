package com.bluewhale.erp.analytics.application.listener;

import com.bluewhale.erp.analytics.application.event.ReportScheduleExecutedEvent;
import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;
import com.bluewhale.erp.analytics.domain.port.ReportNotificationPort;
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

    private final ReportNotificationPort reportNotificationPort = mock(ReportNotificationPort.class);

    private final ReportScheduleExecutedListener listener =
            new ReportScheduleExecutedListener(reportNotificationPort);

    @Test
    @DisplayName("计划执行事件转交通知端口")
    void shouldDelegateToNotificationPort() {
        ReportSchedule schedule = new ReportSchedule();
        schedule.setScheduleNo("SCH-001");
        schedule.setChannel("INTERNAL");
        ReportDefinition report = new ReportDefinition();
        report.setReportNo("RPT-001");
        LocalDateTime runTime = LocalDateTime.of(2026, 12, 2, 8, 0);

        listener.onExecuted(new ReportScheduleExecutedEvent(schedule, report, runTime));

        verify(reportNotificationPort).notifyExecuted(schedule, report, runTime);
    }
}
