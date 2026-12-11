package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiExtractTask;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 抽取任务仓储端口。
 *
 * @author BlueWhale
 */
public interface BiExtractTaskRepository {

    /**
     * 分页查询抽取任务。
     *
     * @param datasetId 数据集过滤（可空）
     * @param status 状态过滤（可空）
     * @param current 页码（从 1 开始）
     * @param size 每页条数
     * @return 当前页任务
     */
    List<BiExtractTask> page(Long datasetId, Integer status, int current, int size);

    /**
     * 统计抽取任务数量。
     *
     * @param datasetId 数据集过滤（可空）
     * @param status 状态过滤（可空）
     * @return 总数
     */
    long count(Long datasetId, Integer status);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 任务
     */
    Optional<BiExtractTask> findById(Long id);

    /**
     * 按数据集查询（一对一）。
     *
     * @param datasetId 数据集主键
     * @return 任务
     */
    Optional<BiExtractTask> findByDatasetId(Long datasetId);

    /**
     * 列出所有启用的定时抽取任务（跨租户，供调度使用）。
     *
     * <p>调度线程没有租户上下文，租户插件按约定跳过过滤，因此这里能读到全部租户；
     * 调用方必须为每条记录显式绑定租户后再执行。</p>
     *
     * @return 任务列表
     */
    List<BiExtractTask> listSchedulable();

    /**
     * 抢占本轮调度（CAS：只有认领时间与预期一致才更新）。
     *
     * @param id 主键
     * @param expected 预期认领时间（可空，表示从未认领）
     * @param next 本次认领时间
     * @return 抢占成功返回 {@code true}
     */
    boolean claimSchedule(Long id, LocalDateTime expected, LocalDateTime next);

    /**
     * 新增并回填主键。
     *
     * @param task 任务
     */
    void insert(BiExtractTask task);

    /**
     * 更新任务（含可置空字段）。
     *
     * @param task 任务
     */
    void update(BiExtractTask task);

    /**
     * 逻辑删除。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
