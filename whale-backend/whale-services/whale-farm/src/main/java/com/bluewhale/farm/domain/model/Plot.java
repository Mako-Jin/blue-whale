package com.bluewhale.farm.domain.model;

import lombok.Data;

import java.time.Duration;
import java.time.LocalDateTime;

/**
 * 菜畦（农场聚合内实体）：固定下标 0–31，同一时刻至多一株作物。
 *
 * @author BlueWhale
 */
@Data
public class Plot {

    /** 持久化主键；空地且从未落库时为 {@code null} */
    private Long id;

    /** 菜畦下标 0–31 */
    private int index;

    /** 作物编码；空地为 {@code null} */
    private String cropCode;

    /** 播种时间 */
    private LocalDateTime plantedAt;

    /** 浇水时间；未浇水为 {@code null} */
    private LocalDateTime wateredAt;

    /** 本次种植累计被偷份数 */
    private int stolenAmount;

    /** 最近偷取访客 ID；未发生偷取为 {@code null} */
    private Long stolenBy;

    /** 访客帮浇时间；未帮浇为 {@code null} */
    private LocalDateTime helpedWateredAt;

    /** 帮浇访客 ID；未帮浇为 {@code null} */
    private Long helpedWateredBy;

    /** 已累计生长毫秒 */
    private long growthMs;

    /** 上次推进生长的时间 */
    private LocalDateTime lastGrowAt;

    /** 行版本号 */
    private long version;

    /**
     * 判断是否为空地。
     *
     * @return 无作物时返回 {@code true}
     */
    public boolean isEmpty() {
        return cropCode == null;
    }

    /**
     * 把生长推进到给定时间。
     *
     * <p>非当季时只更新时间戳、不增加累计量，换季后不会把停长时间补算进去。</p>
     *
     * @param crop 作物
     * @param season 当前季节
     * @param now 当前时间
     */
    public void advance(Crop crop, int season, LocalDateTime now) {
        if (crop == null) {
            return;
        }
        LocalDateTime from = lastGrowAt == null ? now : lastGrowAt;
        long elapsed = Math.max(0, Duration.between(from, now).toMillis());
        double factor = GrowthRule.factor(crop, season);
        if (elapsed > 0 && factor > 0) {
            long total = GrowthRule.totalMs(crop, wateredAt != null, helpedWatered());
            growthMs = Math.min(total, growthMs + Math.round(elapsed * factor));
        }
        lastGrowAt = now;
    }

    /**
     * 是否已成熟。
     *
     * @param crop 作物
     * @return 累计生长达到总时长时返回 {@code true}
     */
    public boolean ripe(Crop crop) {
        return crop != null && growthMs >= GrowthRule.totalMs(crop, wateredAt != null, helpedWatered());
    }

    /**
     * 当前生长进度。
     *
     * @param crop 作物
     * @return 0–1；空地返回 0
     */
    public double progress(Crop crop) {
        if (crop == null) {
            return 0;
        }
        long total = GrowthRule.totalMs(crop, wateredAt != null, helpedWatered());
        return Math.min(1, (double) growthMs / total);
    }

    /**
     * 当前苗情阶段。
     *
     * @param crop 作物
     * @return {@code empty}/{@code seed}/{@code sprout}/{@code ripe}
     */
    public String stage(Crop crop) {
        if (crop == null) {
            return "empty";
        }
        return GrowthRule.stage(growthMs, GrowthRule.totalMs(crop, wateredAt != null, helpedWatered()));
    }

    /**
     * 当前是否因非当季而停长。
     *
     * @param crop 作物
     * @param season 当前季节
     * @return 停长时返回 {@code true}
     */
    public boolean paused(Crop crop, int season) {
        return crop != null && GrowthRule.factor(crop, season) == 0;
    }

    /**
     * 播下一株作物。
     *
     * @param crop 作物
     * @param now 播种时间
     */
    public void plant(Crop crop, LocalDateTime now) {
        this.cropCode = crop.getCropCode();
        this.plantedAt = now;
        this.wateredAt = null;
        this.stolenAmount = 0;
        this.stolenBy = null;
        this.helpedWateredAt = null;
        this.helpedWateredBy = null;
        this.growthMs = 0;
        this.lastGrowAt = now;
    }

    /**
     * 浇一次水。
     *
     * @param now 浇水时间
     */
    public void water(LocalDateTime now) {
        this.wateredAt = now;
    }

    /**
     * 是否已有访客帮浇。
     *
     * @return 帮浇过返回 {@code true}
     */
    public boolean helpedWatered() {
        return helpedWateredAt != null;
    }

    /**
     * 记录一次访客帮浇。
     *
     * @param visitorId 访客 ID
     * @param now 帮浇时间
     */
    public void helpWater(Long visitorId, LocalDateTime now) {
        this.helpedWateredAt = now;
        this.helpedWateredBy = visitorId;
    }

    /**
     * 收获后清空菜畦。
     */
    public void clear() {
        this.cropCode = null;
        this.plantedAt = null;
        this.wateredAt = null;
        this.stolenAmount = 0;
        this.stolenBy = null;
        this.helpedWateredAt = null;
        this.helpedWateredBy = null;
        this.growthMs = 0;
        this.lastGrowAt = null;
    }
}
