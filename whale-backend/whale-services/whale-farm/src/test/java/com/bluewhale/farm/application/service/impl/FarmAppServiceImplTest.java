package com.bluewhale.farm.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.farm.application.command.CropSaveCommand;
import com.bluewhale.farm.application.command.ImportPlotCommand;
import com.bluewhale.farm.application.command.LegacyImportCommand;
import com.bluewhale.farm.application.command.PlotActionCommand;
import com.bluewhale.farm.application.command.PlotPlantCommand;
import com.bluewhale.farm.application.event.FarmEventPublisher;
import com.bluewhale.farm.application.view.CropView;
import com.bluewhale.farm.application.view.FarmStateView;
import com.bluewhale.farm.application.view.HarvestResultView;
import com.bluewhale.farm.application.view.NeighborView;
import com.bluewhale.farm.application.view.PublicFarmStateView;
import com.bluewhale.farm.application.view.StealResultView;
import com.bluewhale.farm.config.FarmVisitProperties;
import com.bluewhale.farm.domain.exception.FarmErrorCode;
import com.bluewhale.farm.domain.model.Crop;
import com.bluewhale.farm.domain.model.PlayerFarm;
import com.bluewhale.farm.domain.model.Plot;
import com.bluewhale.farm.domain.model.Season;
import com.bluewhale.farm.domain.repository.CropRepository;
import com.bluewhale.farm.domain.repository.FarmVisitRepository;
import com.bluewhale.farm.domain.repository.PlayerFarmRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 农庄应用服务单测：玩家状态 / 播种 / 浇水 / 收获 / 版本冲突 / 管理端作物维护。
 *
 * @author BlueWhale
 */
class FarmAppServiceImplTest {

    /** 当前季候（避免测试依赖固定月份） */
    private static final int SEASON = Season.of(LocalDateTime.now());

    private CropRepository cropRepository;

    private PlayerFarmRepository farmRepository;

    private FarmVisitRepository visitRepository;

    private FarmEventPublisher eventPublisher;

    private FarmVisitProperties visitProperties;

    private FarmAppServiceImpl service;

    /**
     * 构造 mock 仓储与应用服务。
     */
    @BeforeEach
    void setUp() {
        cropRepository = Mockito.mock(CropRepository.class);
        farmRepository = Mockito.mock(PlayerFarmRepository.class);
        visitRepository = Mockito.mock(FarmVisitRepository.class);
        eventPublisher = Mockito.mock(FarmEventPublisher.class);
        visitProperties = new FarmVisitProperties();
        service = new FarmAppServiceImpl(cropRepository, farmRepository, visitRepository,
                eventPublisher, visitProperties);
    }

    @Test
    @DisplayName("玩家作物目录仅返回已启用项并支持季节过滤")
    void playerCropsShouldFilterEnabledAndSeason() {
        Crop spring = crop("spring", SEASON, true);
        Crop summer = crop("summer", (SEASON + 1) % 4, true);
        Crop disabled = crop("disabled", SEASON, false);
        when(cropRepository.listEnabled()).thenReturn(List.of(spring, summer));

        assertEquals(1, service.playerCrops(SEASON).size());
        assertEquals(2, service.playerCrops(null).size());
        assertFalse(disabled.isEnabled());
    }

    @Test
    @DisplayName("首次读取时自动建立空农场档案并返回 32 块地")
    void stateShouldCreateProfileOnFirstRead() {
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.empty());

        FarmStateView state = service.state(7L);

        assertEquals(1, state.getStateVersion());
        assertEquals(PlayerFarm.PLOT_COUNT, state.getPlots().size());
        verify(farmRepository).insert(any(PlayerFarm.class));
    }

    @Test
    @DisplayName("围观其他玩家农庄返回只读视图且不建立档案")
    void publicStateShouldReturnOtherFarm() {
        PlayerFarm farm = plantedFarm(9L);
        farm.setVersion(4);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(9L)).thenReturn(Optional.of(farm));

        PublicFarmStateView view = service.publicState(7L, 9L);

        assertEquals(9L, view.getPlayerId());
        assertEquals(4, view.getStateVersion());
        assertEquals(PlayerFarm.PLOT_COUNT, view.getPlots().size());
        assertEquals("qingcai", view.getPlots().get(0).getCropCode());
        verify(farmRepository, never()).insert(any(PlayerFarm.class));
    }

    @Test
    @DisplayName("不能围观自己的农庄")
    void publicStateShouldRejectSelf() {
        BizException exception = assertThrows(BizException.class,
                () -> service.publicState(7L, 7L));
        assertEquals(FarmErrorCode.OWN_FARM_NOT_ALLOWED, exception.getCode());
        verify(farmRepository, never()).findByUserId(anyLong());
    }

    @Test
    @DisplayName("对方没有农庄时返回 41402")
    void publicStateShouldRejectMissingFarm() {
        when(cropRepository.listAll()).thenReturn(List.of());
        when(farmRepository.findByUserId(9L)).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.publicState(7L, 9L));
        assertEquals(FarmErrorCode.FARM_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("邻居列表按最近活跃返回并排除自己")
    void neighborsShouldQueryRecentProfiles() {
        when(farmRepository.listRecentUserIds(7L, 8)).thenReturn(List.of(9L, 10L));

        List<NeighborView> neighbors = service.neighbors(7L);

        assertEquals(2, neighbors.size());
        assertEquals(9L, neighbors.get(0).getPlayerId());
        assertEquals(10L, neighbors.get(1).getPlayerId());
        verify(farmRepository).listRecentUserIds(7L, 8);
    }

    @Test
    @DisplayName("帮浇成功后记录日志、保存主人并推送新版本")
    void helpWaterShouldRecordLogAndPublish() {
        PlayerFarm farm = plantedFarm(9L);
        farm.setVersion(4);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(9L)).thenReturn(Optional.of(farm));
        when(farmRepository.save(any(PlayerFarm.class), eq(4L))).thenReturn(true);
        when(visitRepository.countHelps(eq(7L), any(LocalDateTime.class))).thenReturn(0);
        when(visitRepository.tryRecordHelp(eq(9L), eq(7L), eq(0), eq("qingcai"),
                any(LocalDateTime.class))).thenReturn(true);

        PublicFarmStateView view = service.helpWater(7L, 9L, 0, actionCommand(4L));

        assertTrue(view.getPlots().get(0).isHelpedWatered());
        assertEquals(5, view.getStateVersion());
        verify(visitRepository).tryRecordHelp(eq(9L), eq(7L), eq(0), eq("qingcai"),
                any(LocalDateTime.class));
        verify(eventPublisher).publish(9L, 5L);
    }

    @Test
    @DisplayName("帮浇达到每日上限返回 41017")
    void helpWaterShouldRejectWhenDailyLimitReached() {
        PlayerFarm farm = plantedFarm(9L);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(9L)).thenReturn(Optional.of(farm));
        when(visitRepository.countHelps(eq(7L), any(LocalDateTime.class))).thenReturn(50);

        BizException exception = assertThrows(BizException.class,
                () -> service.helpWater(7L, 9L, 0, actionCommand(1L)));
        assertEquals(FarmErrorCode.HELP_LIMIT_REACHED, exception.getCode());
        verify(visitRepository, never()).tryRecordHelp(anyLong(), anyLong(), anyInt(),
                any(), any());
    }

    @Test
    @DisplayName("偷菜成功后主人扣减、访客粮仓增加并双端推送")
    void stealShouldDeductOwnerAndRewardVisitor() {
        PlayerFarm owner = ripeFarm(9L);
        owner.setVersion(6);
        PlayerFarm visitor = PlayerFarm.empty(7L);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(9L)).thenReturn(Optional.of(owner));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.of(visitor));
        when(farmRepository.save(any(PlayerFarm.class), eq(6L))).thenReturn(true);
        when(farmRepository.save(visitor, 1L)).thenReturn(true);
        when(visitRepository.countSteals(eq(7L), any(LocalDateTime.class))).thenReturn(0);
        when(visitRepository.tryRecordSteal(eq(9L), eq(7L), eq(0), eq("qingcai"),
                any(LocalDateTime.class), eq(1))).thenReturn(true);

        StealResultView result = service.steal(7L, 9L, 0, actionCommand(6L));

        assertEquals("qingcai", result.getCropCode());
        assertEquals(1, result.getAmount());
        assertEquals(1, result.getState().getPlots().get(0).getStolenAmount());
        assertEquals(1, visitor.getGranary().get("qingcai"));
        assertEquals(2, visitor.getVersion());
        verify(eventPublisher).publish(9L, 7L);
        verify(eventPublisher).publish(7L, 2L);
    }

    @Test
    @DisplayName("重复偷同一块地返回 41014")
    void stealShouldRejectDuplicateLog() {
        PlayerFarm owner = ripeFarm(9L);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(9L)).thenReturn(Optional.of(owner));
        when(visitRepository.countSteals(eq(7L), any(LocalDateTime.class))).thenReturn(0);
        when(visitRepository.tryRecordSteal(eq(9L), eq(7L), eq(0), eq("qingcai"),
                any(LocalDateTime.class), eq(1))).thenReturn(false);

        BizException exception = assertThrows(BizException.class,
                () -> service.steal(7L, 9L, 0, actionCommand(1L)));
        assertEquals(FarmErrorCode.ALREADY_STOLEN, exception.getCode());
        verify(farmRepository, never()).save(any(PlayerFarm.class), anyLong());
    }

    @Test
    @DisplayName("偷菜达到每日上限返回 41016")
    void stealShouldRejectWhenDailyLimitReached() {
        PlayerFarm owner = ripeFarm(9L);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(9L)).thenReturn(Optional.of(owner));
        when(visitRepository.countSteals(eq(7L), any(LocalDateTime.class))).thenReturn(20);

        BizException exception = assertThrows(BizException.class,
                () -> service.steal(7L, 9L, 0, actionCommand(1L)));
        assertEquals(FarmErrorCode.STEAL_LIMIT_REACHED, exception.getCode());
        verify(visitRepository, never()).tryRecordSteal(anyLong(), anyLong(), anyInt(),
                any(), any(), anyInt());
    }

    @Test
    @DisplayName("每日限额按配置项生效而非固定常量")
    void visitsShouldHonorConfiguredDailyLimits() {
        visitProperties.setStealDailyLimit(3);
        PlayerFarm owner = ripeFarm(9L);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(9L)).thenReturn(Optional.of(owner));
        when(visitRepository.countSteals(eq(7L), any(LocalDateTime.class))).thenReturn(3);

        BizException exception = assertThrows(BizException.class,
                () -> service.steal(7L, 9L, 0, actionCommand(1L)));
        assertEquals(FarmErrorCode.STEAL_LIMIT_REACHED, exception.getCode());

        visitProperties.setHelpWaterDailyLimit(2);
        PlayerFarm growing = plantedFarm(9L);
        when(farmRepository.findByUserId(9L)).thenReturn(Optional.of(growing));
        when(visitRepository.countHelps(eq(7L), any(LocalDateTime.class))).thenReturn(2);

        BizException help = assertThrows(BizException.class,
                () -> service.helpWater(7L, 9L, 0, actionCommand(1L)));
        assertEquals(FarmErrorCode.HELP_LIMIT_REACHED, help.getCode());
    }

    @Test
    @DisplayName("不能给自己帮浇或偷菜")
    void visitActionsShouldRejectSelf() {
        BizException help = assertThrows(BizException.class,
                () -> service.helpWater(7L, 7L, 0, actionCommand(1L)));
        assertEquals(FarmErrorCode.OWN_FARM_NOT_ALLOWED, help.getCode());

        BizException steal = assertThrows(BizException.class,
                () -> service.steal(7L, 7L, 0, actionCommand(1L)));
        assertEquals(FarmErrorCode.OWN_FARM_NOT_ALLOWED, steal.getCode());
    }

    @Test
    @DisplayName("播种成功后版本递增并落库")
    void plantShouldPersistAndBumpVersion() {
        Crop crop = crop("qingcai", SEASON, true);
        PlayerFarm farm = PlayerFarm.empty(7L);
        when(cropRepository.listAll()).thenReturn(List.of(crop));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.of(farm));
        when(farmRepository.save(any(PlayerFarm.class), eq(1L))).thenReturn(true);

        FarmStateView state = service.plant(7L, 0, plantCommand(crop.getCropCode(), 1L));

        assertEquals(2, state.getStateVersion());
        assertEquals(crop.getCropCode(), state.getPlots().get(0).getCropCode());
        verify(farmRepository).save(farm, 1L);
        // 写成功后推送新版本，供登录态其他端实时重拉
        verify(eventPublisher).publish(7L, 2L);
    }

    @Test
    @DisplayName("期望版本落后时拒绝播种")
    void plantShouldRejectStaleVersion() {
        PlayerFarm farm = PlayerFarm.empty(7L);
        farm.setVersion(5);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.of(farm));

        BizException exception = assertThrows(BizException.class,
                () -> service.plant(7L, 0, plantCommand("qingcai", 4L)));
        assertEquals(FarmErrorCode.VERSION_CONFLICT, exception.getCode());
        verify(farmRepository, never()).save(any(), anyLong());
    }

    @Test
    @DisplayName("落库时版本不匹配返回冲突")
    void plantShouldConflictWhenOptimisticUpdateFails() {
        PlayerFarm farm = PlayerFarm.empty(7L);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.of(farm));
        when(farmRepository.save(any(PlayerFarm.class), eq(1L))).thenReturn(false);

        BizException exception = assertThrows(BizException.class,
                () -> service.plant(7L, 0, plantCommand("qingcai", 1L)));
        assertEquals(FarmErrorCode.VERSION_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("非当季作物拒绝播种")
    void plantShouldRejectOutOfSeason() {
        PlayerFarm farm = PlayerFarm.empty(7L);
        when(cropRepository.listAll()).thenReturn(List.of(crop("snow", (SEASON + 1) % 4, true)));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.of(farm));

        BizException exception = assertThrows(BizException.class,
                () -> service.plant(7L, 0, plantCommand("snow", 1L)));
        assertEquals(FarmErrorCode.CROP_OUT_OF_SEASON, exception.getCode());
    }

    @Test
    @DisplayName("浇水成功后记录时间并递增版本")
    void waterShouldRecordWateredAt() {
        PlayerFarm farm = plantedFarm(7L);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.of(farm));
        when(farmRepository.save(any(PlayerFarm.class), eq(1L))).thenReturn(true);

        FarmStateView state = service.water(7L, 0, actionCommand(1L));

        assertTrue(state.getPlots().get(0).isWatered());
        assertNotNull(state.getPlots().get(0).getWateredAt());
        assertEquals(2, state.getStateVersion());
    }

    @Test
    @DisplayName("收获成熟作物累加粮仓并返回数量")
    void harvestShouldReturnAmountAndFirstTime() {
        PlayerFarm farm = plantedFarm(7L);
        Plot plot = farm.getPlots().get(0);
        plot.setGrowthMs(999_999);
        plot.setLastGrowAt(LocalDateTime.now());
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.of(farm));
        when(farmRepository.save(any(PlayerFarm.class), eq(1L))).thenReturn(true);

        HarvestResultView result = service.harvest(7L, 0, actionCommand(1L));

        assertEquals(2, result.getAmount());
        assertTrue(result.isFirstTime());
        assertNull(result.getState().getPlots().get(0).getCropCode());
        assertEquals(2, result.getState().getGranary().get("qingcai"));
    }

    @Test
    @DisplayName("本地存档导入映射 epoch 并落库")
    void importLegacyShouldMapAndPersist() {
        Crop crop = crop("qingcai", SEASON, true);
        PlayerFarm farm = PlayerFarm.empty(7L);
        when(cropRepository.listAll()).thenReturn(List.of(crop));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.of(farm));
        when(farmRepository.save(any(PlayerFarm.class), eq(1L))).thenReturn(true);

        ImportPlotCommand plot = new ImportPlotCommand();
        plot.setIndex(0);
        plot.setCropCode("qingcai");
        plot.setPlantedAt(System.currentTimeMillis() - 60_000);
        plot.setWatered(true);
        LegacyImportCommand command = new LegacyImportCommand();
        command.setExpectedVersion(1L);
        command.setPlots(List.of(plot));
        command.setGranary(Map.of("qingcai", 4));
        command.setAlbum(List.of("qingcai"));

        FarmStateView state = service.importLegacy(7L, command);

        assertEquals(2, state.getStateVersion());
        assertEquals("qingcai", state.getPlots().get(0).getCropCode());
        assertTrue(state.getPlots().get(0).isWatered());
        assertEquals(4, state.getGranary().get("qingcai"));
        verify(farmRepository).save(farm, 1L);
    }

    @Test
    @DisplayName("已有进度的农场拒绝再次导入")
    void importLegacyShouldRejectNonPristineFarm() {
        PlayerFarm farm = plantedFarm(7L);
        when(cropRepository.listAll()).thenReturn(List.of(crop("qingcai", SEASON, true)));
        when(farmRepository.findByUserId(7L)).thenReturn(Optional.of(farm));

        LegacyImportCommand command = new LegacyImportCommand();
        command.setExpectedVersion(1L);
        BizException exception = assertThrows(BizException.class,
                () -> service.importLegacy(7L, command));
        assertEquals(FarmErrorCode.IMPORT_NOT_ALLOWED, exception.getCode());
    }

    @Test
    @DisplayName("管理端新增 / 编辑 / 上下架 / 删除作物")
    void adminShouldMaintainCropCatalog() {
        Crop existing = crop("qingcai", SEASON, true);
        existing.setId(1L);
        when(cropRepository.findByCode("newcrop")).thenReturn(Optional.empty());
        when(cropRepository.findByCode("taken")).thenReturn(Optional.of(existing));
        when(cropRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(cropRepository.findById(99L)).thenReturn(Optional.empty());

        CropView created = service.createCrop(saveCommand("newcrop"));
        assertEquals("newcrop", created.getCropCode());

        CropView updated = service.updateCrop(1L, saveCommand("qingcai"));
        assertEquals("青菜", updated.getNameZh());

        CropView enabled = service.changeEnabled(1L, false);
        assertFalse(enabled.isEnabled());

        service.deleteCrop(1L);
        verify(cropRepository).deleteById(1L);

        assertEquals(FarmErrorCode.CROP_CODE_CONFLICT, assertThrows(BizException.class,
                () -> service.createCrop(saveCommand("taken"))).getCode());
        assertEquals(FarmErrorCode.CROP_NOT_FOUND, assertThrows(BizException.class,
                () -> service.deleteCrop(99L)).getCode());
        assertEquals(FarmErrorCode.CROP_CODE_CONFLICT, assertThrows(BizException.class,
                () -> service.updateCrop(1L, saveCommand("taken"))).getCode());
    }

    @Test
    @DisplayName("管理端列表返回全部作物（含停用）")
    void adminCropsShouldReturnAll() {
        when(cropRepository.listAll()).thenReturn(List.of(
                crop("a", SEASON, true), crop("b", SEASON, false)));
        assertEquals(2, service.adminCrops().size());
    }

    /**
     * 构造带一株已种作物的农场。
     *
     * @param userId 用户 ID
     * @return 农场
     */
    private PlayerFarm plantedFarm(Long userId) {
        PlayerFarm farm = PlayerFarm.empty(userId);
        farm.attachCatalog(java.util.Map.of("qingcai", crop("qingcai", SEASON, true)));
        farm.getPlots().get(0).plant(crop("qingcai", SEASON, true), LocalDateTime.now());
        farm.getPlots().get(0).setId(11L);
        farm.getPlots().get(0).setLastGrowAt(LocalDateTime.now());
        return farm;
    }

    /**
     * 构造一块已成熟作物的农场。
     *
     * @param userId 用户 ID
     * @return 农场
     */
    private PlayerFarm ripeFarm(Long userId) {
        PlayerFarm farm = plantedFarm(userId);
        farm.getPlots().get(0).setGrowthMs(999_999);
        farm.getPlots().get(0).setLastGrowAt(LocalDateTime.now());
        return farm;
    }

    /**
     * 构造测试作物。
     *
     * @param code 编码
     * @param season 适种季
     * @param enabled 是否启用
     * @return 作物
     */
    private Crop crop(String code, int season, boolean enabled) {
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

    /**
     * 构造播种命令。
     *
     * @param cropCode 作物编码
     * @param version 期望版本
     * @return 命令
     */
    private PlotPlantCommand plantCommand(String cropCode, Long version) {
        PlotPlantCommand command = new PlotPlantCommand();
        command.setCropCode(cropCode);
        command.setExpectedVersion(version);
        return command;
    }

    /**
     * 构造浇水 / 收获命令。
     *
     * @param version 期望版本
     * @return 命令
     */
    private PlotActionCommand actionCommand(Long version) {
        PlotActionCommand command = new PlotActionCommand();
        command.setExpectedVersion(version);
        return command;
    }

    /**
     * 构造作物保存命令。
     *
     * @param code 作物编码
     * @return 命令
     */
    private CropSaveCommand saveCommand(String code) {
        CropSaveCommand command = new CropSaveCommand();
        command.setCropCode(code);
        command.setNameZh("青菜");
        command.setNameEn("Greens");
        command.setSeason(SEASON);
        command.setGrowSeconds(180);
        command.setWaterBoost(0.4);
        command.setYieldAmount(2);
        command.setLeafColor("#6f9a45");
        command.setRipeColor("#a8c95a");
        command.setPlantHeight(0.45);
        command.setStemWidth(0.05);
        command.setLeafCount(4);
        command.setLeafWidth(0.14);
        command.setLeafLength(0.32);
        command.setFruitSize(0.0);
        return command;
    }
}
