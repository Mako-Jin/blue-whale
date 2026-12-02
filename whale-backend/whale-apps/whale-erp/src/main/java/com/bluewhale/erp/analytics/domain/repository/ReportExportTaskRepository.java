package com.bluewhale.erp.analytics.domain.repository;

import com.bluewhale.erp.analytics.domain.model.ReportExportTask;

import java.util.Optional;

/**
 * 报表异步导出任务仓储。
 *
 * @author BlueWhale
 */
public interface ReportExportTaskRepository {

    /**
     * 新增导出任务。
     *
     * @param task 导出任务
     */
    void insert(ReportExportTask task);

    /**
     * 更新导出任务。
     *
     * @param task 导出任务
     */
    void update(ReportExportTask task);

    /**
     * 按任务编号查询。
     *
     * @param taskNo 任务编号
     * @return 导出任务
     */
    Optional<ReportExportTask> findByTaskNo(String taskNo);

    /**
     * 按任务编号前缀统计数量，用于生成当日流水号。
     *
     * @param prefix 前缀
     * @return 数量
     */
    long countByPrefix(String prefix);
}
