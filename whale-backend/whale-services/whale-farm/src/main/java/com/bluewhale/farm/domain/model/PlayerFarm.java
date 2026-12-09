package com.bluewhale.farm.domain.model;

import com.bluewhale.farm.domain.exception.FarmErrorCode;
import lombok.Data;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 玩家农场聚合根：固定 32 块菜畦 + 粮仓 + 农事册。
 *
 * <p>不变量：一块地同一时刻只能有一株作物；播种必须空地、作物存在且当季；
 * 浇水一生一次；收获必须成熟；每次写操作版本号 +1，客户端携带期望版本。</p>
 *
 * @author BlueWhale
 */
@Data
public class PlayerFarm {

    /** 固定菜畦数量 */
    public static final int PLOT_COUNT = 32;

    /** 主键（档案行 ID） */
    private Long id;

    /** 所属用户 */
    private Long userId;

    /** 聚合版本号（写操作递增） */
    private long version;

    /** 粮仓：作物编码 → 数量 */
    private Map<String, Integer> granary = new LinkedHashMap<>();

    /** 农事册：首次收获过的作物编码 */
    private Set<String> album = new LinkedHashSet<>();

    /** 32 块菜畦，下标与列表位置一致 */
    private List<Plot> plots = new ArrayList<>();

    /** 当前作物目录（由应用服务注入，不持久化） */
    private transient Map<String, Crop> catalog = Map.of();

    /**
     * 创建一个空的玩家农场。
     *
     * @param userId 用户 ID
     * @return 32 块空地、版本 1 的农场
     */
    public static PlayerFarm empty(Long userId) {
        PlayerFarm farm = new PlayerFarm();
        farm.userId = userId;
        farm.version = 1;
        List<Plot> plots = new ArrayList<>(PLOT_COUNT);
        for (int i = 0; i < PLOT_COUNT; i += 1) {
            Plot plot = new Plot();
            plot.setIndex(i);
            plots.add(plot);
        }
        farm.plots = plots;
        return farm;
    }

    /**
     * 注入作物目录。
     *
     * @param crops 以编码为键的作物目录
     */
    public void attachCatalog(Map<String, Crop> crops) {
        this.catalog = crops == null ? Map.of() : crops;
    }

    /**
     * 把全部已种菜畦的生长推进到给定时间。
     *
     * @param now 当前时间
     * @param season 当前季节
     * @return 有作物被推进时返回 {@code true}
     */
    public boolean refresh(LocalDateTime now, int season) {
        boolean changed = false;
        for (Plot plot : plots) {
            if (plot.isEmpty()) {
                continue;
            }
            Crop crop = catalog.get(plot.getCropCode());
            if (crop == null) {
                continue;
            }
            plot.advance(crop, season, now);
            changed = true;
        }
        return changed;
    }

    /**
     * 播种。
     *
     * @param index 菜畦下标
     * @param cropCode 作物编码
     * @param now 当前时间
     * @param season 当前季节
     */
    public void plant(int index, String cropCode, LocalDateTime now, int season) {
        Plot plot = requirePlot(index);
        Crop crop = requireCrop(cropCode);
        if (!plot.isEmpty()) {
            throw FarmErrorCode.exception(FarmErrorCode.PLOT_NOT_EMPTY);
        }
        if (!crop.isEnabled()) {
            throw FarmErrorCode.exception(FarmErrorCode.CROP_DISABLED);
        }
        if (crop.getSeason() != season) {
            throw FarmErrorCode.exception(FarmErrorCode.CROP_OUT_OF_SEASON);
        }
        plot.plant(crop, now);
        plot.setVersion(plot.getVersion() + 1);
        version += 1;
    }

    /**
     * 浇水（一块地一生一次）。
     *
     * @param index 菜畦下标
     * @param now 当前时间
     */
    public void water(int index, LocalDateTime now) {
        Plot plot = requirePlot(index);
        if (plot.isEmpty()) {
            throw FarmErrorCode.exception(FarmErrorCode.PLOT_EMPTY);
        }
        Crop crop = requireCrop(plot.getCropCode());
        if (plot.getWateredAt() != null) {
            throw FarmErrorCode.exception(FarmErrorCode.ALREADY_WATERED);
        }
        if (plot.ripe(crop)) {
            throw FarmErrorCode.exception(FarmErrorCode.ALREADY_RIPE);
        }
        plot.water(now);
        plot.setVersion(plot.getVersion() + 1);
        version += 1;
    }

    /**
     * 访客帮忙浇水：仅生长中的菜畦，每块地每次种植只接受一次帮浇。
     *
     * @param index 菜畦下标
     * @param visitorId 访客 ID
     * @param now 帮浇时间
     */
    public void helpWater(int index, Long visitorId, LocalDateTime now) {
        Plot plot = requirePlot(index);
        if (plot.isEmpty()) {
            throw FarmErrorCode.exception(FarmErrorCode.PLOT_EMPTY);
        }
        Crop crop = requireCrop(plot.getCropCode());
        if (plot.ripe(crop)) {
            throw FarmErrorCode.exception(FarmErrorCode.ALREADY_RIPE);
        }
        if (plot.helpedWatered()) {
            throw FarmErrorCode.exception(FarmErrorCode.ALREADY_HELPED_WATERED);
        }
        plot.helpWater(visitorId, now);
        plot.setVersion(plot.getVersion() + 1);
        version += 1;
    }

    /**
     * 计算某块地可被偷走的份数（扣除已偷量并为主人保留至少 1 份）。
     *
     * @param index 菜畦下标
     * @return 可偷份数；产量为 1 或已被偷到保底时返回 0
     */
    public int stealableAmount(int index) {
        Plot plot = requirePlot(index);
        if (plot.isEmpty()) {
            throw FarmErrorCode.exception(FarmErrorCode.PLOT_EMPTY);
        }
        Crop crop = requireCrop(plot.getCropCode());
        if (!plot.ripe(crop)) {
            throw FarmErrorCode.exception(FarmErrorCode.NOT_RIPE);
        }
        return Math.max(0, crop.getYieldAmount() - plot.getStolenAmount() - 1);
    }

    /**
     * 访客偷走 1 份成熟作物。
     *
     * @param index 菜畦下标
     * @param visitorId 访客 ID
     * @return 实际偷取份数（固定 1）
     */
    public int steal(int index, Long visitorId) {
        int amount = stealableAmount(index);
        if (amount <= 0) {
            throw FarmErrorCode.exception(FarmErrorCode.NOTHING_TO_STEAL);
        }
        Plot plot = plots.get(index);
        plot.setStolenAmount(plot.getStolenAmount() + 1);
        plot.setStolenBy(visitorId);
        plot.setVersion(plot.getVersion() + 1);
        version += 1;
        return 1;
    }

    /**
     * 收获成熟作物，粮仓累加、农事册首次收录。
     *
     * @param index 菜畦下标
     * @return 收获结果
     */
    public Harvest harvest(int index) {
        Plot plot = requirePlot(index);
        if (plot.isEmpty()) {
            throw FarmErrorCode.exception(FarmErrorCode.PLOT_EMPTY);
        }
        Crop crop = requireCrop(plot.getCropCode());
        if (!plot.ripe(crop)) {
            throw FarmErrorCode.exception(FarmErrorCode.NOT_RIPE);
        }
        // 被访客偷走的部分不再归主人，收获时从产量里扣除
        int amount = Math.max(0, crop.getYieldAmount() - plot.getStolenAmount());
        granary.merge(crop.getCropCode(), amount, Integer::sum);
        boolean firstTime = album.add(crop.getCropCode());
        Harvest harvest = new Harvest(index, crop.getCropCode(), amount, firstTime);
        plot.clear();
        plot.setVersion(plot.getVersion() + 1);
        version += 1;
        return harvest;
    }

    /**
     * 判断农场是否仍是一张白纸（用于允许一次本地存档导入）。
     *
     * @return 无作物、无粮仓、无农事册且版本为 1 时返回 {@code true}
     */
    public boolean isPristine() {
        if (version != 1 || !granary.isEmpty() || !album.isEmpty()) {
            return false;
        }
        for (Plot plot : plots) {
            if (!plot.isEmpty()) {
                return false;
            }
        }
        return true;
    }

    /**
     * 一次性导入本地旧存档。
     *
     * <p>只允许在空白农场上执行；非法下标、未知/停用作物与重复下标会被跳过。
     * 生长按服务端当前季节折算，客户端上报的时间不作为权威。</p>
     *
     * @param legacyPlots 本地菜畦
     * @param legacyGranary 本地粮仓
     * @param legacyAlbum 本地农事册
     * @param now 服务端当前时间
     * @param season 服务端当前季节
     */
    public void importLegacy(List<LegacyPlot> legacyPlots, Map<String, Integer> legacyGranary,
                             List<String> legacyAlbum, LocalDateTime now, int season) {
        if (!isPristine()) {
            throw FarmErrorCode.exception(FarmErrorCode.IMPORT_NOT_ALLOWED);
        }
        Set<Integer> used = new HashSet<>();
        if (legacyPlots != null) {
            for (LegacyPlot item : legacyPlots) {
                importPlot(item, used, now, season);
            }
        }
        if (legacyGranary != null) {
            for (Map.Entry<String, Integer> entry : legacyGranary.entrySet()) {
                Crop crop = catalog.get(entry.getKey());
                Integer amount = entry.getValue();
                if (crop != null && amount != null && amount > 0) {
                    granary.merge(entry.getKey(), amount, Integer::sum);
                }
            }
        }
        if (legacyAlbum != null) {
            for (String code : legacyAlbum) {
                if (catalog.containsKey(code)) {
                    album.add(code);
                }
            }
        }
        version += 1;
    }

    /**
     * 导入单块菜畦，非法数据直接跳过。
     *
     * @param item 本地菜畦
     * @param used 已导入下标
     * @param now 服务端当前时间
     * @param season 服务端当前季节
     */
    private void importPlot(LegacyPlot item, Set<Integer> used, LocalDateTime now, int season) {
        if (item == null || item.getIndex() < 0 || item.getIndex() >= PLOT_COUNT
                || !used.add(item.getIndex())) {
            return;
        }
        Crop crop = catalog.get(item.getCropCode());
        if (crop == null || !crop.isEnabled()) {
            return;
        }
        Plot plot = plots.get(item.getIndex());
        LocalDateTime plantedAt = item.getPlantedAt();
        if (plantedAt == null || plantedAt.isAfter(now)) {
            plantedAt = now;
        }
        plot.plant(crop, plantedAt);
        if (item.isWatered()) {
            plot.setWateredAt(now);
        }
        long elapsed = Math.max(0, Duration.between(plantedAt, now).toMillis());
        long total = GrowthRule.totalMs(crop, item.isWatered(), false);
        plot.setGrowthMs(Math.min(total, Math.round(elapsed * GrowthRule.factor(crop, season))));
        plot.setLastGrowAt(now);
        plot.setVersion(plot.getVersion() + 1);
    }

    /**
     * 取指定下标的菜畦。
     *
     * @param index 菜畦下标
     * @return 菜畦
     */
    public Plot requirePlot(int index) {
        if (index < 0 || index >= plots.size()) {
            throw FarmErrorCode.exception(FarmErrorCode.PLOT_INDEX_INVALID);
        }
        return plots.get(index);
    }

    /**
     * 取指定编码的作物。
     *
     * @param cropCode 作物编码
     * @return 作物
     */
    public Crop requireCrop(String cropCode) {
        Crop crop = cropCode == null ? null : catalog.get(cropCode);
        if (crop == null) {
            throw FarmErrorCode.exception(FarmErrorCode.CROP_UNKNOWN);
        }
        return crop;
    }
}
