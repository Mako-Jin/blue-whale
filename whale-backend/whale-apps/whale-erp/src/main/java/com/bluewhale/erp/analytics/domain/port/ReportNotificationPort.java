package com.bluewhale.erp.analytics.domain.port;

import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;

import java.time.LocalDateTime;

/**
 * 报表计划执行通知端口。
 *
 * <p>报表计划执行成功后按计划的渠道与接收人推送通知；实现方负责把领域语义
 * 翻译成消息服务可识别的渠道码与接收人结构，失败只记日志、不影响执行结果。</p>
 *
 * @author BlueWhale
 */
public interface ReportNotificationPort {

    /**
     * 推送报表计划执行通知。
     *
     * @param schedule 已执行的计划
     * @param report   计划引用的报表定义
     * @param runTime  本次执行时间
     */
    void notifyExecuted(ReportSchedule schedule, ReportDefinition report, LocalDateTime runTime);
}
