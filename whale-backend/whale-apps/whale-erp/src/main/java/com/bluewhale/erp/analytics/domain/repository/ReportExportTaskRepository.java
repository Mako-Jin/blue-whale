package com.bluewhale.erp.analytics.domain.repository;

import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;
import com.bluewhale.erp.analytics.domain.model.ReportExportTask;

import java.time.LocalDateTime;
import java.util.List;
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

    /**
     * 分页查询导出任务（关键字匹配任务号/报表号，状态可选）。
     *
     * @param query 查询条件
     * @return 导出任务
     */
    List<ReportExportTask> pageTasks(AnalyticsQuery query);

    /**
     * 统计导出任务。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long countTasks(AnalyticsQuery query);

    /**
     * 查询创建时间早于阈值的终态任务（SUCCESS/FAILED），用于过期清理。
     *
     * @param threshold 创建时间上界（不含）
     * @param limit     单次最大条数
     * @return 到期任务（按创建时间升序）
     */
    List<ReportExportTask> listExpired(LocalDateTime threshold, int limit);

    /**
     * 物理删除导出任务记录（清理专用，绕开逻辑删除）。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
