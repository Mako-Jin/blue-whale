package com.bluewhale.farm.application.support;

import com.bluewhale.farm.application.view.CropView;
import com.bluewhale.farm.application.view.FarmStateView;
import com.bluewhale.farm.application.view.PublicFarmStateView;
import com.bluewhale.farm.domain.model.Crop;
import com.bluewhale.farm.domain.model.PlayerFarm;
import com.bluewhale.farm.domain.model.Season;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 农场视图装配单测：作物字段映射、32 块菜畦展开与空位处理。
 *
 * @author BlueWhale
 */
class FarmViewAssemblerTest {

    @Test
    @DisplayName("作物视图映射颜色、生长毫秒与启用状态")
    void cropViewShouldMapAllFields() {
        Crop crop = crop("qingcai", true, 0);
        CropView view = FarmViewAssembler.toCropView(crop);
        assertEquals("qingcai", view.getCropCode());
        assertEquals("青菜", view.getNameZh());
        assertEquals(180_000, view.getGrowMs());
        assertEquals(0x6f9a45, view.getLeaf());
        assertEquals(0xa8c95a, view.getRipe());
        assertTrue(view.isEnabled());
    }

    @Test
    @DisplayName("农场状态展开 32 块菜畦并区分已种与空地")
    void stateViewShouldExpandPlots() {
        LocalDateTime now = LocalDateTime.of(2026, 12, 9, 12, 0);
        Crop winter = crop("luobo", true, Season.WINTER);
        Crop spring = crop("qingcai", false, Season.SPRING);
        PlayerFarm farm = PlayerFarm.empty(7L);
        farm.attachCatalog(Map.of("luobo", winter, "qingcai", spring));
        farm.getPlots().get(0).plant(winter, now.minusSeconds(30));
        farm.getPlots().get(0).setGrowthMs(30_000);
        farm.getPlots().get(0).setLastGrowAt(now);
        farm.getGranary().put("luobo", 3);
        farm.getAlbum().add("luobo");

        FarmStateView view = FarmViewAssembler.toStateView(farm, List.of(winter, spring), now, Season.WINTER);

        assertEquals(now.atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli(),
                view.getServerTime());
        assertEquals(Season.WINTER, view.getSeason());
        assertEquals(1, view.getStateVersion());
        assertEquals(PlayerFarm.PLOT_COUNT, view.getPlots().size());
        assertEquals("luobo", view.getPlots().get(0).getCropCode());
        assertNotNull(view.getPlots().get(0).getPlantedAt());
        assertEquals(30_000, view.getPlots().get(0).getGrowthMs());
        assertEquals("seed", view.getPlots().get(0).getStage());
        assertNull(view.getPlots().get(1).getCropCode());
        assertEquals("empty", view.getPlots().get(1).getStage());
        assertFalse(view.getPlots().get(1).isRipe());
        assertEquals(1, view.getCrops().size());
        assertEquals(3, view.getGranary().get("luobo"));
        assertEquals(List.of("luobo"), view.getAlbum());
    }

    @Test
    @DisplayName("围观视图只暴露菜畦与版本，不含粮仓与农事册")
    void publicStateViewShouldHidePrivateState() {
        LocalDateTime now = LocalDateTime.of(2026, 12, 9, 12, 0);
        Crop winter = crop("luobo", true, Season.WINTER);
        PlayerFarm farm = PlayerFarm.empty(12L);
        farm.setVersion(5);
        farm.attachCatalog(Map.of("luobo", winter));
        farm.getPlots().get(0).plant(winter, now.minusSeconds(30));
        farm.getPlots().get(0).setGrowthMs(30_000);
        farm.getPlots().get(0).setLastGrowAt(now);
        farm.getPlots().get(0).setStolenAmount(1);
        farm.getPlots().get(0).setHelpedWateredAt(now);
        farm.getGranary().put("luobo", 3);
        farm.getAlbum().add("luobo");

        PublicFarmStateView view = FarmViewAssembler.toPublicStateView(
                farm, List.of(winter), now, Season.WINTER);

        assertEquals(12L, view.getPlayerId());
        assertEquals(5, view.getStateVersion());
        assertEquals(Season.WINTER, view.getSeason());
        assertEquals(PlayerFarm.PLOT_COUNT, view.getPlots().size());
        assertEquals(1, view.getPlots().get(0).getStolenAmount());
        assertTrue(view.getPlots().get(0).isHelpedWatered());
        assertEquals(1, view.getCrops().size());
    }

    @Test
    @DisplayName("非法颜色文本回退白色")
    void invalidColorShouldFallbackToWhite() {
        Crop crop = crop("broken", true, 0);
        crop.setLeafColor("green");
        crop.setRipeColor(null);
        assertEquals(0xFFFFFF, crop.leafRgb());
        assertEquals(0xFFFFFF, crop.ripeRgb());
    }

    /**
     * 构造测试作物。
     *
     * @param code 编码
     * @param enabled 是否启用
     * @param season 适种季
     * @return 作物
     */
    private Crop crop(String code, boolean enabled, int season) {
        Crop crop = new Crop();
        crop.setCropCode(code);
        crop.setNameZh("青菜");
        crop.setNameEn("Greens");
        crop.setSeason(season);
        crop.setGrowSeconds(180);
        crop.setWaterBoost(0.4);
        crop.setYieldAmount(2);
        crop.setLeafColor("#6f9a45");
        crop.setRipeColor("#a8c95a");
        crop.setEnabled(enabled);
        crop.setSortNo(1);
        return crop;
    }
}
