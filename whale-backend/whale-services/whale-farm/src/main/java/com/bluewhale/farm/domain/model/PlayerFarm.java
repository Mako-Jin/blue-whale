package com.bluewhale.farm.domain.model;

import com.bluewhale.farm.domain.exception.FarmErrorCode;
import lombok.Data;

import java.time.LocalDateTime;
import java.util.ArrayList;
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
        int amount = crop.getYieldAmount();
        granary.merge(crop.getCropCode(), amount, Integer::sum);
        boolean firstTime = album.add(crop.getCropCode());
        Harvest harvest = new Harvest(index, crop.getCropCode(), amount, firstTime);
        plot.clear();
        plot.setVersion(plot.getVersion() + 1);
        version += 1;
        return harvest;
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
