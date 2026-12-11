package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiPreAggregate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 预聚合定义仓储。
 *
 * @author BlueWhale
 */
public interface BiPreAggregateRepository {

    /**
     * 分页查询。
     *
     * @param datasetId 数据集过滤（可空）
     * @param status 状态过滤（可空）
     * @param current 页码
     * @param size 每页条数
     * @return 当前页数据
     */
    List<BiPreAggregate> page(Long datasetId, Integer status, int current, int size);

    /**
     * 统计总数。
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
     * @return 定义
     */
    Optional<BiPreAggregate> findById(Long id);

    /**
     * 按编码查询（租户内唯一）。
     *
     * @param code 编码
     * @return 定义
     */
    Optional<BiPreAggregate> findByCode(String code);

    /**
     * 按数据集查询（用于删除引用保护与命中匹配）。
     *
     * @param datasetId 数据集主键
     * @return 定义列表
     */
    List<BiPreAggregate> listByDatasetId(Long datasetId);

    /**
     * 列出所有启用的定时刷新定义（跨租户，供调度使用）。
     *
     * <p>调度线程没有租户上下文，租户插件按约定跳过过滤，因此这里能读到全部租户；
     * 调用方必须为每条记录显式绑定租户后再执行。</p>
     *
     * @return 定义列表
     */
    List<BiPreAggregate> listSchedulable();

    /**
     * 插入。
     *
     * @param aggregate 定义
     */
    void insert(BiPreAggregate aggregate);

    /**
     * 更新。
     *
     * @param aggregate 定义
     */
    void update(BiPreAggregate aggregate);

    /**
     * 物理删除。
     *
     * @param id 主键
     */
    void deleteById(Long id);

    /**
     * 抢占本轮调度（CAS：只有认领时间与预期一致才更新）。
     *
     * <p>多实例同时扫描到同一任务时，只有第一个执行 CAS 的实例能拿到执行权，
     * 其余实例因影响行数为 0 直接跳过，避免同一 cron 被重复执行。</p>
     *
     * @param id 主键
     * @param expected 预期认领时间（可空，表示从未认领）
     * @param next 本次认领时间
     * @return 抢占成功返回 {@code true}
     */
    boolean claimSchedule(Long id, LocalDateTime expected, LocalDateTime next);
}
