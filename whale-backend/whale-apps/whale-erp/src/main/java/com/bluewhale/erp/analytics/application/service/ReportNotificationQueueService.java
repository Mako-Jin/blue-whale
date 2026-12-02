package com.bluewhale.erp.analytics.application.service;

import com.bluewhale.erp.analytics.application.event.ReportScheduleExecutedEvent;

/**
 * 报表计划通知重试队列服务。
 *
 * <p>执行事件先落任务表再投递；失败按指数退避写入下次尝试时间，
 * 由定时任务扫描到期任务重投，次数耗尽置为 FAILED。</p>
 *
 * @author BlueWhale
 */
public interface ReportNotificationQueueService {

    /**
     * 入队并立即尝试投递一次。
     *
     * @param event 计划执行事件
     */
    void enqueue(ReportScheduleExecutedEvent event);

    /**
     * 扫描并投递到期任务（多实例由调用方加分布式锁）。
     *
     * @return 本轮处理的任务数
     */
    int dispatchDue();
}
