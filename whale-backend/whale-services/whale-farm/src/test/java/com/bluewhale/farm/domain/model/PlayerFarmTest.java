package com.bluewhale.farm.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.farm.domain.exception.FarmErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 玩家农场聚合规则单测：播种 / 浇水 / 收获 / 跨季暂停 / 版本递增。
 *
 * @author BlueWhale
 */
class PlayerFarmTest {

    /** 春季基准时间（4 月） */
    private static final LocalDateTime SPRING_TIME = LocalDateTime.of(2026, 4, 1, 12, 0);

    /** 夏季时间（7 月） */
    private static final LocalDateTime SUMMER_TIME = LocalDateTime.of(2026, 7, 1, 12, 0);

    private PlayerFarm farm;

    /**
     * 构造带青菜目录的空农场。
     */
    @BeforeEach
    void setUp() {
        farm = PlayerFarm.empty(1001L);
        Crop crop = crop("qingcai", Season.SPRING, 60, 0.4, 2);
        farm.attachCatalog(Map.of("qingcai", crop));
    }

    @Test
    @DisplayName("播种、浇水、成熟收获的完整闭环")
    void plantWaterHarvestShouldFollowRules() {
        farm.plant(0, "qingcai", SPRING_TIME, Season.SPRING);
        assertEquals(2, farm.getVersion());
        assertFalse(farm.getPlots().get(0).isEmpty());
        assertEquals("seed", farm.getPlots().get(0).stage(cropAt(0)));

        farm.water(0, SPRING_TIME);
        assertEquals(3, farm.getVersion());
        assertTrue(farm.getPlots().get(0).getWateredAt() != null);

        farm.refresh(SPRING_TIME.plusSeconds(36), Season.SPRING);
        assertTrue(farm.getPlots().get(0).ripe(cropAt(0)));

        Harvest harvest = farm.harvest(0);
        assertEquals(2, harvest.getAmount());
        assertTrue(harvest.isFirstTime());
        assertEquals(4, farm.getVersion());
        assertTrue(farm.getPlots().get(0).isEmpty());
        assertEquals(2, farm.getGranary().get("qingcai"));
        assertTrue(farm.getAlbum().contains("qingcai"));
    }

    @Test
    @DisplayName("已有作物的菜畦拒绝再次播种")
    void plantShouldRejectOccupiedPlot() {
        farm.plant(0, "qingcai", SPRING_TIME, Season.SPRING);
        BizException exception = assertThrows(BizException.class,
                () -> farm.plant(0, "qingcai", SPRING_TIME, Season.SPRING));
        assertEquals(FarmErrorCode.PLOT_NOT_EMPTY, exception.getCode());
    }

    @Test
    @DisplayName("非当季作物拒绝播种")
    void plantShouldRejectOutOfSeasonCrop() {
        BizException exception = assertThrows(BizException.class,
                () -> farm.plant(0, "qingcai", SPRING_TIME, Season.SUMMER));
        assertEquals(FarmErrorCode.CROP_OUT_OF_SEASON, exception.getCode());
    }

    @Test
    @DisplayName("未知作物拒绝播种")
    void plantShouldRejectUnknownCrop() {
        BizException exception = assertThrows(BizException.class,
                () -> farm.plant(0, "unknown", SPRING_TIME, Season.SPRING));
        assertEquals(FarmErrorCode.CROP_UNKNOWN, exception.getCode());
    }

    @Test
    @DisplayName("跨季停长的时间不会在换季后补算")
    void pausedGrowthShouldNotAccumulate() {
        farm.plant(0, "qingcai", SPRING_TIME, Season.SPRING);
        farm.refresh(SPRING_TIME.plusMinutes(10), Season.SUMMER);
        assertEquals(0, farm.getPlots().get(0).getGrowthMs());

        farm.refresh(SPRING_TIME.plusMinutes(10).plusSeconds(10), Season.SPRING);
        assertEquals(10_000, farm.getPlots().get(0).getGrowthMs());
    }

    @Test
    @DisplayName("浇水一生一次，成熟后不再浇水")
    void waterShouldRejectDuplicateAndRipe() {
        farm.plant(0, "qingcai", SPRING_TIME, Season.SPRING);
        farm.water(0, SPRING_TIME);
        BizException duplicate = assertThrows(BizException.class,
                () -> farm.water(0, SPRING_TIME.plusSeconds(1)));
        assertEquals(FarmErrorCode.ALREADY_WATERED, duplicate.getCode());

        farm.plant(1, "qingcai", SPRING_TIME, Season.SPRING);
        farm.refresh(SPRING_TIME.plusMinutes(1), Season.SPRING);
        BizException ripe = assertThrows(BizException.class,
                () -> farm.water(1, SPRING_TIME.plusMinutes(1)));
        assertEquals(FarmErrorCode.ALREADY_RIPE, ripe.getCode());
    }

    @Test
    @DisplayName("帮浇减半加速，每块地只能帮浇一次且成熟后拒绝")
    void helpWaterShouldSpeedUpOnce() {
        farm.plant(0, "qingcai", SPRING_TIME, Season.SPRING);
        farm.helpWater(0, 2002L, SPRING_TIME);
        assertTrue(farm.getPlots().get(0).helpedWatered());
        assertEquals(2002L, farm.getPlots().get(0).getHelpedWateredBy());
        assertEquals(48_000, GrowthRule.totalMs(cropAt(0), false, true));

        BizException duplicate = assertThrows(BizException.class,
                () -> farm.helpWater(0, 2003L, SPRING_TIME.plusSeconds(1)));
        assertEquals(FarmErrorCode.ALREADY_HELPED_WATERED, duplicate.getCode());

        farm.plant(1, "qingcai", SPRING_TIME, Season.SPRING);
        farm.refresh(SPRING_TIME.plusMinutes(1), Season.SPRING);
        BizException ripe = assertThrows(BizException.class,
                () -> farm.helpWater(1, 2002L, SPRING_TIME.plusMinutes(1)));
        assertEquals(FarmErrorCode.ALREADY_RIPE, ripe.getCode());
    }

    @Test
    @DisplayName("偷菜固定 1 份且主人至少保留 1 份，收获按被偷量扣减")
    void stealShouldKeepOneForOwner() {
        farm.plant(0, "qingcai", SPRING_TIME, Season.SPRING);
        farm.refresh(SPRING_TIME.plusSeconds(60), Season.SPRING);
        assertEquals(1, farm.stealableAmount(0));
        assertEquals(1, farm.steal(0, 2002L));
        assertEquals(1, farm.getPlots().get(0).getStolenAmount());
        assertEquals(2002L, farm.getPlots().get(0).getStolenBy());
        assertEquals(0, farm.stealableAmount(0));

        BizException noMore = assertThrows(BizException.class,
                () -> farm.steal(0, 2003L));
        assertEquals(FarmErrorCode.NOTHING_TO_STEAL, noMore.getCode());

        Harvest harvest = farm.harvest(0);
        assertEquals(1, harvest.getAmount());
    }

    @Test
    @DisplayName("产量为 1 的作物不可偷")
    void singleYieldCropShouldNotBeStealable() {
        Crop single = crop("single", Season.SPRING, 60, 0.4, 1);
        farm.attachCatalog(Map.of("single", single));
        farm.plant(0, "single", SPRING_TIME, Season.SPRING);
        farm.refresh(SPRING_TIME.plusSeconds(60), Season.SPRING);

        assertEquals(0, farm.stealableAmount(0));
        BizException exception = assertThrows(BizException.class,
                () -> farm.steal(0, 2002L));
        assertEquals(FarmErrorCode.NOTHING_TO_STEAL, exception.getCode());
    }

    @Test
    @DisplayName("未成熟不能收获，空地不能收获")
    void harvestShouldRejectUnripeAndEmpty() {
        BizException empty = assertThrows(BizException.class, () -> farm.harvest(0));
        assertEquals(FarmErrorCode.PLOT_EMPTY, empty.getCode());

        farm.plant(0, "qingcai", SPRING_TIME, Season.SPRING);
        BizException unripe = assertThrows(BizException.class, () -> farm.harvest(0));
        assertEquals(FarmErrorCode.NOT_RIPE, unripe.getCode());
    }

    @Test
    @DisplayName("空白农场可一次性导入本地存档，非法项被跳过且不可重复导入")
    void importLegacyShouldOnlyAcceptPristineFarm() {
        LocalDateTime now = SPRING_TIME.plusSeconds(120);
        List<LegacyPlot> legacy = List.of(
                new LegacyPlot(0, "qingcai", SPRING_TIME, true),
                new LegacyPlot(0, "qingcai", SPRING_TIME, false),
                new LegacyPlot(99, "qingcai", SPRING_TIME, false),
                new LegacyPlot(1, "unknown", SPRING_TIME, false),
                new LegacyPlot(2, "qingcai", now.plusMinutes(1), false));

        farm.importLegacy(legacy, Map.of("qingcai", 3), List.of("qingcai", "unknown"),
                now, Season.SPRING);

        assertEquals(2, farm.getVersion());
        assertFalse(farm.getPlots().get(0).isEmpty());
        assertTrue(farm.getPlots().get(0).getWateredAt() != null);
        assertEquals(36_000, farm.getPlots().get(0).getGrowthMs());
        assertTrue(farm.getPlots().get(0).ripe(cropAt(0)));
        assertTrue(farm.getPlots().get(1).isEmpty());
        assertFalse(farm.getPlots().get(2).isEmpty());
        assertEquals(0, farm.getPlots().get(2).getGrowthMs());
        assertEquals(3, farm.getGranary().get("qingcai"));
        assertEquals(Set.of("qingcai"), farm.getAlbum());
        assertFalse(farm.isPristine());

        BizException exception = assertThrows(BizException.class,
                () -> farm.importLegacy(legacy, Map.of(), List.of(), now, Season.SPRING));
        assertEquals(FarmErrorCode.IMPORT_NOT_ALLOWED, exception.getCode());
    }

    @Test
    @DisplayName("菜畦下标越界返回参数错误")
    void plotIndexShouldBeValidated() {
        BizException exception = assertThrows(BizException.class,
                () -> farm.plant(PlayerFarm.PLOT_COUNT, "qingcai", SPRING_TIME, Season.SPRING));
        assertEquals(FarmErrorCode.PLOT_INDEX_INVALID, exception.getCode());
    }

    /**
     * 构造测试作物。
     *
     * @param code 编码
     * @param season 适种季
     * @param growSeconds 生长秒数
     * @param waterBoost 浇水缩短比例
     * @param yieldAmount 收获数量
     * @return 作物
     */
    private Crop crop(String code, int season, int growSeconds, double waterBoost, int yieldAmount) {
        Crop crop = new Crop();
        crop.setCropCode(code);
        crop.setNameZh("青菜");
        crop.setNameEn("Greens");
        crop.setSeason(season);
        crop.setGrowSeconds(growSeconds);
        crop.setWaterBoost(waterBoost);
        crop.setYieldAmount(yieldAmount);
        crop.setLeafColor("#6f9a45");
        crop.setRipeColor("#a8c95a");
        crop.setEnabled(true);
        return crop;
    }

    /**
     * 取当前菜畦上的作物。
     *
     * @param index 菜畦下标
     * @return 作物
     */
    private Crop cropAt(int index) {
        return farm.requireCrop(farm.getPlots().get(index).getCropCode());
    }
}
