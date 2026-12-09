package com.bluewhale.farm.domain.repository;

import com.bluewhale.farm.domain.model.PlayerFarm;

import java.util.List;
import java.util.Optional;

/**
 * 玩家农场仓储端口。
 *
 * @author BlueWhale
 */
public interface PlayerFarmRepository {

    /**
     * 按用户查询农场（租户隔离由持久化插件保证）。
     *
     * @param userId 用户 ID
     * @return 农场；尚未建立档案时为空
     */
    Optional<PlayerFarm> findByUserId(Long userId);

    /**
     * 建立空农场档案。
     *
     * @param farm 农场
     */
    void insert(PlayerFarm farm);

    /**
     * 以期望版本做乐观更新。
     *
     * @param farm 已推进版本号的农场
     * @param expectedVersion 读取时的版本号
     * @return 版本匹配并写入成功时返回 {@code true}
     */
    boolean save(PlayerFarm farm, long expectedVersion);

    /**
     * 只刷新生长量与推进时间，不改聚合版本。
     *
     * @param farm 农场
     */
    void updateGrowth(PlayerFarm farm);

    /**
     * 查询同租户内最近活跃的其他玩家（按档案更新时间倒序）。
     *
     * @param excludeUserId 需要排除的玩家（通常是当前用户）
     * @param limit 最多返回条数
     * @return 玩家 ID 列表
     */
    List<Long> listRecentUserIds(Long excludeUserId, int limit);
}
