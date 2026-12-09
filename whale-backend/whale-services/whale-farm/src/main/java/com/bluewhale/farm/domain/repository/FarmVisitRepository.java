package com.bluewhale.farm.domain.repository;

import java.time.LocalDateTime;

/**
 * 跨玩家拜访记录端口：帮浇 / 偷菜日志与每日次数统计。
 *
 * <p>日志表的唯一键保证「每块地每次种植每个访客只能帮浇 / 偷一次」，
 * 端口用布尔返回值表达幂等结果，避免应用层区分具体持久化异常。</p>
 *
 * @author BlueWhale
 */
public interface FarmVisitRepository {

    /**
     * 记录一次帮浇。
     *
     * @param ownerId 被帮浇玩家 ID
     * @param visitorId 帮浇访客 ID
     * @param plotIndex 菜畦下标
     * @param cropCode 作物编码
     * @param plantedAt 本次种植时间
     * @return 首次记录返回 {@code true}；重复帮浇返回 {@code false}
     */
    boolean tryRecordHelp(Long ownerId, Long visitorId, int plotIndex, String cropCode,
                          LocalDateTime plantedAt);

    /**
     * 记录一次偷菜。
     *
     * @param ownerId 被偷玩家 ID
     * @param visitorId 偷取访客 ID
     * @param plotIndex 菜畦下标
     * @param cropCode 作物编码
     * @param plantedAt 本次种植时间
     * @param amount 偷取份数
     * @return 首次记录返回 {@code true}；重复偷取返回 {@code false}
     */
    boolean tryRecordSteal(Long ownerId, Long visitorId, int plotIndex, String cropCode,
                           LocalDateTime plantedAt, int amount);

    /**
     * 统计访客自某时刻起的帮浇次数。
     *
     * @param visitorId 访客 ID
     * @param since 起始时间
     * @return 次数
     */
    int countHelps(Long visitorId, LocalDateTime since);

    /**
     * 统计访客自某时刻起的偷菜次数。
     *
     * @param visitorId 访客 ID
     * @param since 起始时间
     * @return 次数
     */
    int countSteals(Long visitorId, LocalDateTime since);
}
