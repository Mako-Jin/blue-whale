package com.bluewhale.farm.application.support;

import com.bluewhale.farm.application.view.CropView;
import com.bluewhale.farm.application.view.FarmStateView;
import com.bluewhale.farm.application.view.PlotStateView;
import com.bluewhale.farm.application.view.PublicFarmStateView;
import com.bluewhale.farm.domain.model.Crop;
import com.bluewhale.farm.domain.model.GrowthRule;
import com.bluewhale.farm.domain.model.PlayerFarm;
import com.bluewhale.farm.domain.model.Plot;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 农场领域对象到视图的装配器。
 *
 * @author BlueWhale
 */
public final class FarmViewAssembler {

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private FarmViewAssembler() {
    }

    /**
     * 作物转视图。
     *
     * @param crop 作物
     * @return 作物视图
     */
    public static CropView toCropView(Crop crop) {
        CropView view = new CropView();
        view.setId(crop.getId());
        view.setCropCode(crop.getCropCode());
        view.setNameZh(crop.getNameZh());
        view.setNameEn(crop.getNameEn());
        view.setSeason(crop.getSeason());
        view.setGrowSeconds(crop.getGrowSeconds());
        view.setGrowMs(crop.growMs());
        view.setWaterBoost(crop.getWaterBoost());
        view.setYieldAmount(crop.getYieldAmount());
        view.setLeafColor(crop.getLeafColor());
        view.setRipeColor(crop.getRipeColor());
        view.setPlantHeight(crop.getPlantHeight());
        view.setStemWidth(crop.getStemWidth());
        view.setLeafCount(crop.getLeafCount());
        view.setLeafWidth(crop.getLeafWidth());
        view.setLeafLength(crop.getLeafLength());
        view.setFruitSize(crop.getFruitSize());
        view.setLeaf(crop.leafRgb());
        view.setRipe(crop.ripeRgb());
        view.setIconUrl(crop.getIconUrl());
        view.setEnabled(crop.isEnabled());
        view.setSortNo(crop.getSortNo());
        view.setDescription(crop.getDescription());
        view.setCreateTime(crop.getCreateTime());
        view.setUpdateTime(crop.getUpdateTime());
        return view;
    }

    /**
     * 农场转完整状态视图。
     *
     * @param farm 农场
     * @param crops 作物目录（含停用，供已种作物渲染）
     * @param now 服务端当前时间
     * @param season 服务端判定的季节
     * @return 农场状态视图
     */
    public static FarmStateView toStateView(PlayerFarm farm, List<Crop> crops,
                                            LocalDateTime now, int season) {
        Map<String, Crop> byCode = new LinkedHashMap<>();
        List<CropView> enabled = collectCrops(crops, byCode);
        FarmStateView view = new FarmStateView();
        view.setServerTime(now.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli());
        view.setSeason(season);
        view.setStateVersion(farm.getVersion());
        view.setPlots(toPlotViews(farm, byCode, season));
        view.setGranary(new LinkedHashMap<>(farm.getGranary()));
        view.setAlbum(new ArrayList<>(farm.getAlbum()));
        view.setCrops(enabled);
        return view;
    }

    /**
     * 农场转只读围观视图（不含粮仓与农事册）。
     *
     * @param farm 被围观农场
     * @param crops 作物目录（含停用，供已种作物渲染）
     * @param now 服务端当前时间
     * @param season 服务端判定的季节
     * @return 围观视图
     */
    public static PublicFarmStateView toPublicStateView(PlayerFarm farm, List<Crop> crops,
                                                        LocalDateTime now, int season) {
        Map<String, Crop> byCode = new LinkedHashMap<>();
        List<CropView> enabled = collectCrops(crops, byCode);
        PublicFarmStateView view = new PublicFarmStateView();
        view.setPlayerId(farm.getUserId());
        view.setServerTime(now.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli());
        view.setSeason(season);
        view.setStateVersion(farm.getVersion());
        view.setPlots(toPlotViews(farm, byCode, season));
        view.setCrops(enabled);
        return view;
    }

    /**
     * 建立作物编码索引并挑出已启用作物。
     *
     * @param crops 作物目录
     * @param byCode 输出：编码 → 作物
     * @return 已启用作物视图
     */
    private static List<CropView> collectCrops(List<Crop> crops, Map<String, Crop> byCode) {
        List<CropView> enabled = new ArrayList<>();
        for (Crop crop : crops) {
            byCode.put(crop.getCropCode(), crop);
            if (crop.isEnabled()) {
                enabled.add(toCropView(crop));
            }
        }
        return enabled;
    }

    /**
     * 展开 32 块菜畦。
     *
     * @param farm 农场
     * @param byCode 编码 → 作物
     * @param season 当前季节
     * @return 菜畦视图列表
     */
    private static List<PlotStateView> toPlotViews(PlayerFarm farm, Map<String, Crop> byCode, int season) {
        List<PlotStateView> plots = new ArrayList<>(PlayerFarm.PLOT_COUNT);
        for (Plot plot : farm.getPlots()) {
            plots.add(toPlotView(plot, byCode.get(plot.getCropCode()), season));
        }
        return plots;
    }

    /**
     * 菜畦转视图。
     *
     * @param plot 菜畦
     * @param crop 菜畦上的作物；空地为 {@code null}
     * @param season 当前季节
     * @return 菜畦状态视图
     */
    private static PlotStateView toPlotView(Plot plot, Crop crop, int season) {
        boolean watered = plot.getWateredAt() != null;
        PlotStateView view = new PlotStateView();
        view.setIndex(plot.getIndex());
        view.setCropCode(plot.getCropCode());
        view.setPlantedAt(epoch(plot.getPlantedAt()));
        view.setWateredAt(epoch(plot.getWateredAt()));
        view.setWatered(watered);
        view.setStolenAmount(plot.getStolenAmount());
        view.setHelpedWatered(plot.getHelpedWateredAt() != null);
        view.setGrowthMs(plot.getGrowthMs());
        view.setTotalMs(crop == null ? 0 : GrowthRule.totalMs(crop, watered, plot.helpedWatered()));
        view.setProgress(plot.progress(crop));
        view.setStage(plot.stage(crop));
        view.setPaused(plot.paused(crop, season));
        view.setRipe(plot.ripe(crop));
        return view;
    }

    /**
     * 时间转 epoch 毫秒。
     *
     * @param time 时间
     * @return epoch 毫秒；空值返回 {@code null}
     */
    private static Long epoch(LocalDateTime time) {
        return time == null ? null : time.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
    }
}
