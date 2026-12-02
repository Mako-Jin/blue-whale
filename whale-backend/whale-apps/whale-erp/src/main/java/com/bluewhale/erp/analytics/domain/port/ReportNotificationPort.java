package com.bluewhale.erp.analytics.domain.port;

import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;

import java.time.LocalDateTime;

/**
 * 报表计划执行通知端口。
 *
 * <p>报表计划执行成功后按计划的渠道与接收人推送通知；实现方负责把领域语义
 * 翻译成消息服务可识别的渠道码与接收人结构。返回 {@code false} 表示可重试失败，
 * 由通知重试队列按退避策略重投；关闭或渠道/接收人无效视为无需投递，返回 {@code true}。</p>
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
     * @return {@code true} 投递成功或无需投递；{@code false} 可重试失败
     */
    boolean notifyExecuted(ReportSchedule schedule, ReportDefinition report, LocalDateTime runTime);
}
