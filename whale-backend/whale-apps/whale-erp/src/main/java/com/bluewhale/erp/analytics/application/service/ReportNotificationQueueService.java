package com.bluewhale.erp.analytics.application.service;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.analytics.application.event.ReportScheduleExecutedEvent;
import com.bluewhale.erp.analytics.application.view.ReportNotifyTaskView;
import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;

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

    /**
     * 分页查询通知任务。
     *
     * @param query 查询条件（状态/关键字/页码）
     * @return 分页结果
     */
    PageResult<ReportNotifyTaskView> page(AnalyticsQuery query);

    /**
     * 人工重投失败任务（重置重试次数后立即尝试一次）。
     *
     * @param id 任务主键
     * @return 重投后的任务
     */
    ReportNotifyTaskView retry(Long id);

    /**
     * 清理超过保留期的终态任务（SUCCESS / FAILED）。
     *
     * @return 清理条数
     */
    int cleanupExpired();

    /**
     * 回填存量通知任务的拼音检索列。
     *
     * <p>V66 新增拼音列后，历史任务该列为空；按创建时间分批生成检索串，单轮最多处理
     * {@code pinyinBackfillMaxBatches} 批（{@code <=0} 表示不限），可重复执行（幂等）。</p>
     *
     * @return 回填成功条数
     */
    int backfillPinyin();
}
