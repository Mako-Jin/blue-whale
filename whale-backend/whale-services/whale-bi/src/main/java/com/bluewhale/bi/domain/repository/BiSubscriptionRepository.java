package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiSubscription;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

/**
 * 订阅仓储端口。
 *
 * @author BlueWhale
 */
public interface BiSubscriptionRepository {

    /**
     * 分页查询。
     *
     * @param status 状态过滤（可空）
     * @param current 页码
     * @param size 每页条数
     * @return 当前页数据
     */
    List<BiSubscription> page(Integer status, int current, int size);

    /**
     * 统计总数。
     *
     * @param status 状态过滤（可空）
     * @return 总数
     */
    long count(Integer status);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 订阅
     */
    Optional<BiSubscription> findById(Long id);

    /**
     * 按名称查询（租户内唯一）。
     *
     * @param name 名称
     * @return 订阅
     */
    Optional<BiSubscription> findByName(String name);

    /**
     * 列出所有启用的订阅（跨租户，供调度使用）。
     *
     * <p>调度线程没有租户上下文，租户插件按约定跳过过滤；调用方必须为每条记录
     * 显式绑定租户后再执行。</p>
     *
     * @return 订阅列表
     */
    List<BiSubscription> listSchedulable();

    /**
     * 插入。
     *
     * @param subscription 订阅
     */
    void insert(BiSubscription subscription);

    /**
     * 更新（含可置空字段）。
     *
     * @param subscription 订阅
     */
    void update(BiSubscription subscription);

    /**
     * 逻辑删除。
     *
     * @param id 主键
     */
    void deleteById(Long id);

    /**
     * 抢占本轮调度（CAS：只有认领时间与预期一致才更新）。
     *
     * @param id 主键
     * @param expected 预期认领时间（可空，表示从未认领）
     * @param next 本次认领时间
     * @return 抢占成功返回 {@code true}
     */
    boolean claimSchedule(Long id, LocalDateTime expected, LocalDateTime next);
}
