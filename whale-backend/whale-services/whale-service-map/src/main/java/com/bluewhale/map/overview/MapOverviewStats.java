package com.bluewhale.map.overview;

import java.time.LocalDate;
import java.util.List;

/**
 * 舆图司（MAP）一次统计快照。
 *
 * <p>四笔资产（打点 / 围栏 / 解析缓存 / 本月调用）各占一张牌，柱图另用一份数据：
 * <b>近七日的调用量</b>。存量说明"舆图上画着多少东西"，调用量说明"这张舆图还有没有人用"——
 * 一个地图服务最危险的死法不是报错，而是没人再问它，屏风上却照样画得满满当当。</p>
 *
 * <p>配额口径是<b>本月</b>：供应商额度（如高德 150000 次/月）按月计量，
 * 看日用量会让人误以为还有余量，实际月初几天就可能打穿整月额度。</p>
 *
 * <p><b>同屏两套维度，不可相互印证。</b>{@code quotaUsedMonth} 是平台维度（配额按 Key 计，
 * 各租户共用，{@code map_quota_monthly} 没有 tenant_id）；{@code recentDays} 是租户维度
 * （{@code map_quota_usage} 有 tenant_id）。单租户「本月有调用、今日没有」完全正常，
 * 两个数也不能相减。</p>
 *
 * @param locationTotal   业务打点总数（未删除，按 bizType/bizId 唯一）
 * @param fenceTotal      围栏总数（未删除，含停用）
 * @param fenceEnabled    启用中的围栏数
 * @param fenceCircle     圆形围栏数（启用 + 停用都算，看的是台账构成）
 * @param fencePolygon    多边形围栏数
 * @param cacheTotal      地址解析缓存条数（含已过期未清的行）
 * @param cacheExpired    其中已过期的条数（过期不等于要清：命中时会被覆盖）
 * @param quotaUsedMonth  本月已用调用次数（平台维度：各租户共用一个 Key）
 * @param quotaLimitMonth 本月上限合计（各供应商月度上限相加；0 表示全部不限）
 * @param providersMonth  参与统计的供应商数
 * @param recentDays      近 7 日调用量（租户维度，按日期升序、今天在最后）
 * @author BlueWhale
 */
public record MapOverviewStats(
        long locationTotal,
        long fenceTotal,
        long fenceEnabled,
        long fenceCircle,
        long fencePolygon,
        long cacheTotal,
        long cacheExpired,
        long quotaUsedMonth,
        long quotaLimitMonth,
        int providersMonth,
        List<DailyUsage> recentDays) {

    /**
     * 近七日中的一天。
     *
     * @param day 日期
     * @param used 当日调用次数（各供应商合计）
     */
    public record DailyUsage(LocalDate day, long used) {
    }

    /**
     * 停用中的围栏数。
     *
     * @return 停用围栏数
     */
    public long fenceDisabled() {
        return Math.max(0L, fenceTotal - fenceEnabled);
    }

    /**
     * 今日调用量（取近七日序列的最后一天）。
     *
     * <p><b>租户维度</b>，与 {@link #quotaUsedMonth()}（平台维度）不是同一口径：
     * 单租户"本月有调用但今日没有"完全正常，告警语义不受影响。</p>
     *
     * @return 今日调用次数（本租户）
     */
    public long quotaUsedToday() {
        return recentDays == null || recentDays.isEmpty() ? 0L : recentDays.get(recentDays.size() - 1).used();
    }
}
