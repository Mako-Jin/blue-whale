package com.bluewhale.erp.analytics.domain.repository;

import com.bluewhale.erp.analytics.domain.model.ReportNotifyTask;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 报表计划通知任务仓储。
 *
 * @author BlueWhale
 */
public interface ReportNotifyTaskRepository {

    /**
     * 新增通知任务。
     *
     * @param task 通知任务
     */
    void insert(ReportNotifyTask task);

    /**
     * 更新通知任务。
     *
     * @param task 通知任务
     */
    void update(ReportNotifyTask task);

    /**
     * 查询到期待投递任务（状态 PENDING 且下次尝试时间不晚于当前）。
     *
     * @param now   当前时间
     * @param limit 单次最大条数
     * @return 到期任务（按下次尝试时间升序）
     */
    List<ReportNotifyTask> listDue(LocalDateTime now, int limit);
}
