package com.bluewhale.farm.domain.model;

/**
 * 生长规则：把作物参数与当前季节换算成所需总时长、生长系数与苗情阶段。
 *
 * <p>规则是纯函数，不依赖持久化与框架，便于直接单测。</p>
 *
 * @author BlueWhale
 */
public final class GrowthRule {

    /** 冬季温棚半速系数 */
    private static final double WINTER_FACTOR = 0.5;

    /** 苗期进度上限 */
    private static final double SEED_PROGRESS = 0.3;

    /**
     * 私有构造器：规则工具类，禁止实例化。
     */
    private GrowthRule() {
    }

    /**
     * 计算一株作物从播种到成熟所需的总毫秒数。
     *
     * <p>主人浇水按 {@code 1 - waterBoost} 缩短；访客帮浇在此基础上再乘
     * {@code 1 - waterBoost / 2}（力度减半，避免一次帮浇直接催熟）。</p>
     *
     * @param crop 作物
     * @param watered 主人是否已浇水
     * @param helpedWatered 是否有访客帮浇
     * @return 所需总毫秒数（至少 1）
     */
    public static long totalMs(Crop crop, boolean watered, boolean helpedWatered) {
        double factor = watered ? 1 - crop.getWaterBoost() : 1;
        if (helpedWatered) {
            factor *= 1 - crop.getWaterBoost() / 2;
        }
        return Math.max(1L, Math.round(crop.growMs() * factor));
    }

    /**
     * 当前季节的生长系数。
     *
     * @param crop 作物
     * @param season 当前季节
     * @return 1 当季、0 非当季停长；冬季当季按 0.5 温棚半速
     */
    public static double factor(Crop crop, int season) {
        if (crop.getSeason() != season) {
            return 0;
        }
        return season == Season.WINTER ? WINTER_FACTOR : 1;
    }

    /**
     * 计算生长阶段。
     *
     * @param growthMs 已累计生长毫秒
     * @param totalMs 所需总毫秒
     * @return {@code empty}/{@code seed}/{@code sprout}/{@code ripe}
     */
    public static String stage(long growthMs, long totalMs) {
        if (totalMs <= 0) {
            return "ripe";
        }
        double progress = Math.min(1, (double) growthMs / totalMs);
        if (progress >= 1) {
            return "ripe";
        }
        return progress < SEED_PROGRESS ? "seed" : "sprout";
    }
}
