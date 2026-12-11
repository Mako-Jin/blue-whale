package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiExportTask;

import java.util.List;
import java.util.Optional;

/**
 * 导出任务仓储端口。
 *
 * @author BlueWhale
 */
public interface BiExportTaskRepository {

    /**
     * 分页查询（按创建时间倒序）。
     *
     * @param status 状态过滤（可空）
     * @param current 页码
     * @param size 每页条数
     * @return 当前页数据
     */
    List<BiExportTask> page(String status, int current, int size);

    /**
     * 统计总数。
     *
     * @param status 状态过滤（可空）
     * @return 总数
     */
    long count(String status);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 导出任务
     */
    Optional<BiExportTask> findById(Long id);

    /**
     * 插入并回填主键。
     *
     * @param task 导出任务
     */
    void insert(BiExportTask task);

    /**
     * 更新（含可置空字段）。
     *
     * @param task 导出任务
     */
    void update(BiExportTask task);
}
