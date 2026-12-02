package com.bluewhale.erp.analytics.application.event;

import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;

import java.time.LocalDateTime;

/**
 * 报表计划已执行事件。
 *
 * <p>在计划执行的事务内发布，通知监听器在事务提交后调用外部消息服务，
 * 避免把出站 HTTP 留在事务边界内。</p>
 *
 * @param schedule 已执行的计划
 * @param report   计划引用的报表定义
 * @param runTime  本次执行时间
 * @author BlueWhale
 */
public record ReportScheduleExecutedEvent(ReportSchedule schedule,
                                          ReportDefinition report,
                                          LocalDateTime runTime) {
}
