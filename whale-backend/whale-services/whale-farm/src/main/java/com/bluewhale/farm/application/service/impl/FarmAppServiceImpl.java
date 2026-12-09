package com.bluewhale.farm.application.service.impl;

import com.bluewhale.farm.application.command.CropSaveCommand;
import com.bluewhale.farm.application.command.ImportPlotCommand;
import com.bluewhale.farm.application.command.LegacyImportCommand;
import com.bluewhale.farm.application.command.PlotActionCommand;
import com.bluewhale.farm.application.command.PlotPlantCommand;
import com.bluewhale.farm.application.event.FarmEventPublisher;
import com.bluewhale.farm.application.service.FarmAppService;
import com.bluewhale.farm.application.support.FarmViewAssembler;
import com.bluewhale.farm.application.view.CropView;
import com.bluewhale.farm.application.view.FarmStateView;
import com.bluewhale.farm.application.view.HarvestResultView;
import com.bluewhale.farm.application.view.NeighborView;
import com.bluewhale.farm.application.view.PublicFarmStateView;
import com.bluewhale.farm.application.view.StealResultView;
import com.bluewhale.farm.config.FarmVisitProperties;
import com.bluewhale.farm.domain.exception.FarmErrorCode;
import com.bluewhale.farm.domain.model.Crop;
import com.bluewhale.farm.domain.model.Harvest;
import com.bluewhale.farm.domain.model.LegacyPlot;
import com.bluewhale.farm.domain.model.PlayerFarm;
import com.bluewhale.farm.domain.model.Plot;
import com.bluewhale.farm.domain.model.Season;
import com.bluewhale.farm.domain.repository.CropRepository;
import com.bluewhale.farm.domain.repository.FarmVisitRepository;
import com.bluewhale.farm.domain.repository.PlayerFarmRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 农庄用例实现。
 *
 * <p>事务只包住本地聚合加载 → 领域行为 → 保存；生长在读取时推进，
 * 写操作以农场版本号做乐观锁，版本不匹配返回冲突码。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class FarmAppServiceImpl implements FarmAppService {

    /** 邻居列表最多返回人数 */
    private static final int NEIGHBOR_LIMIT = 8;

    private final CropRepository cropRepository;

    private final PlayerFarmRepository farmRepository;

    private final FarmVisitRepository visitRepository;

    private final FarmEventPublisher eventPublisher;

    private final FarmVisitProperties visitProperties;

    @Override
    public List<CropView> playerCrops(Integer season) {
        return cropRepository.listEnabled().stream()
                .filter(crop -> season == null || crop.getSeason() == season)
                .map(FarmViewAssembler::toCropView)
                .toList();
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FarmStateView state(Long userId) {
        LocalDateTime now = LocalDateTime.now();
        int season = Season.of(now);
        List<Crop> crops = cropRepository.listAll();
        PlayerFarm farm = requireFarm(userId, crops);
        if (farm.refresh(now, season)) {
            farmRepository.updateGrowth(farm);
        }
        return FarmViewAssembler.toStateView(farm, crops, now, season);
    }

    @Override
    @Transactional(readOnly = true)
    public PublicFarmStateView publicState(Long viewerId, Long playerId) {
        if (playerId == null) {
            throw FarmErrorCode.exception(FarmErrorCode.FARM_NOT_FOUND);
        }
        if (playerId.equals(viewerId)) {
            throw FarmErrorCode.exception(FarmErrorCode.OWN_FARM_NOT_ALLOWED);
        }
        LocalDateTime now = LocalDateTime.now();
        int season = Season.of(now);
        List<Crop> crops = cropRepository.listAll();
        PlayerFarm farm = farmRepository.findByUserId(playerId)
                .orElseThrow(() -> FarmErrorCode.exception(FarmErrorCode.FARM_NOT_FOUND));
        farm.attachCatalog(catalogOf(crops));
        // 只读围观：生长在内存里推进到当前时刻，不写回主人的生长字段
        farm.refresh(now, season);
        return FarmViewAssembler.toPublicStateView(farm, crops, now, season);
    }

    @Override
    public List<NeighborView> neighbors(Long userId) {
        List<Long> playerIds = farmRepository.listRecentUserIds(userId, NEIGHBOR_LIMIT);
        List<NeighborView> neighbors = new ArrayList<>(playerIds.size());
        for (Long playerId : playerIds) {
            NeighborView view = new NeighborView();
            view.setPlayerId(playerId);
            neighbors.add(view);
        }
        return neighbors;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PublicFarmStateView helpWater(Long visitorId, Long ownerId, int index,
                                         PlotActionCommand command) {
        ensureNotSelf(visitorId, ownerId);
        LocalDateTime now = LocalDateTime.now();
        int season = Season.of(now);
        List<Crop> crops = cropRepository.listAll();
        PlayerFarm farm = requireOtherFarm(ownerId, crops);
        long expected = command.getExpectedVersion();
        ensureVersion(farm, expected);
        farm.refresh(now, season);
        farm.helpWater(index, visitorId, now);
        if (visitRepository.countHelps(visitorId, startOfDay(now))
                >= visitProperties.getHelpWaterDailyLimit()) {
            throw FarmErrorCode.exception(FarmErrorCode.HELP_LIMIT_REACHED);
        }
        Plot plot = farm.requirePlot(index);
        if (!visitRepository.tryRecordHelp(ownerId, visitorId, index,
                plot.getCropCode(), plot.getPlantedAt())) {
            throw FarmErrorCode.exception(FarmErrorCode.ALREADY_HELPED_WATERED);
        }
        persist(farm, expected);
        eventPublisher.publish(ownerId, farm.getVersion());
        return FarmViewAssembler.toPublicStateView(farm, crops, now, season);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public StealResultView steal(Long visitorId, Long ownerId, int index, PlotActionCommand command) {
        ensureNotSelf(visitorId, ownerId);
        LocalDateTime now = LocalDateTime.now();
        int season = Season.of(now);
        List<Crop> crops = cropRepository.listAll();
        PlayerFarm ownerFarm = requireOtherFarm(ownerId, crops);
        long expected = command.getExpectedVersion();
        ensureVersion(ownerFarm, expected);
        ownerFarm.refresh(now, season);
        if (ownerFarm.stealableAmount(index) <= 0) {
            throw FarmErrorCode.exception(FarmErrorCode.NOTHING_TO_STEAL);
        }
        if (visitRepository.countSteals(visitorId, startOfDay(now))
                >= visitProperties.getStealDailyLimit()) {
            throw FarmErrorCode.exception(FarmErrorCode.STEAL_LIMIT_REACHED);
        }
        Plot plot = ownerFarm.requirePlot(index);
        if (!visitRepository.tryRecordSteal(ownerId, visitorId, index,
                plot.getCropCode(), plot.getPlantedAt(), 1)) {
            throw FarmErrorCode.exception(FarmErrorCode.ALREADY_STOLEN);
        }
        int amount = ownerFarm.steal(index, visitorId);
        persist(ownerFarm, expected);

        // 访客所得进入自己的粮仓，不计入农事册；访客农场用刚读到的版本保存，
        // 冲突时整个事务回滚，避免「主人被偷了、访客没收到」。
        PlayerFarm visitorFarm = requireFarm(visitorId, crops);
        long visitorVersion = visitorFarm.getVersion();
        visitorFarm.getGranary().merge(plot.getCropCode(), amount, Integer::sum);
        visitorFarm.setVersion(visitorVersion + 1);
        persist(visitorFarm, visitorVersion);

        eventPublisher.publish(ownerId, ownerFarm.getVersion());
        eventPublisher.publish(visitorId, visitorFarm.getVersion());

        StealResultView view = new StealResultView();
        view.setCropCode(plot.getCropCode());
        view.setAmount(amount);
        view.setState(FarmViewAssembler.toPublicStateView(ownerFarm, crops, now, season));
        return view;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FarmStateView plant(Long userId, int index, PlotPlantCommand command) {
        LocalDateTime now = LocalDateTime.now();
        int season = Season.of(now);
        List<Crop> crops = cropRepository.listAll();
        PlayerFarm farm = requireFarm(userId, crops);
        long expected = command.getExpectedVersion();
        ensureVersion(farm, expected);
        farm.refresh(now, season);
        farm.plant(index, command.getCropCode(), now, season);
        persist(farm, expected);
        eventPublisher.publish(userId, farm.getVersion());
        return FarmViewAssembler.toStateView(farm, crops, now, season);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FarmStateView water(Long userId, int index, PlotActionCommand command) {
        LocalDateTime now = LocalDateTime.now();
        int season = Season.of(now);
        List<Crop> crops = cropRepository.listAll();
        PlayerFarm farm = requireFarm(userId, crops);
        long expected = command.getExpectedVersion();
        ensureVersion(farm, expected);
        farm.refresh(now, season);
        farm.water(index, now);
        persist(farm, expected);
        eventPublisher.publish(userId, farm.getVersion());
        return FarmViewAssembler.toStateView(farm, crops, now, season);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public HarvestResultView harvest(Long userId, int index, PlotActionCommand command) {
        LocalDateTime now = LocalDateTime.now();
        int season = Season.of(now);
        List<Crop> crops = cropRepository.listAll();
        PlayerFarm farm = requireFarm(userId, crops);
        long expected = command.getExpectedVersion();
        ensureVersion(farm, expected);
        farm.refresh(now, season);
        Harvest harvest = farm.harvest(index);
        persist(farm, expected);
        eventPublisher.publish(userId, farm.getVersion());
        HarvestResultView view = new HarvestResultView();
        view.setPlotIndex(harvest.getPlotIndex());
        view.setCropCode(harvest.getCropCode());
        view.setAmount(harvest.getAmount());
        view.setFirstTime(harvest.isFirstTime());
        view.setState(FarmViewAssembler.toStateView(farm, crops, now, season));
        return view;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public FarmStateView importLegacy(Long userId, LegacyImportCommand command) {
        LocalDateTime now = LocalDateTime.now();
        int season = Season.of(now);
        List<Crop> crops = cropRepository.listAll();
        PlayerFarm farm = requireFarm(userId, crops);
        long expected = command.getExpectedVersion();
        ensureVersion(farm, expected);
        farm.importLegacy(toLegacyPlots(command.getPlots()), command.getGranary(),
                command.getAlbum(), now, season);
        persist(farm, expected);
        eventPublisher.publish(userId, farm.getVersion());
        return FarmViewAssembler.toStateView(farm, crops, now, season);
    }

    @Override
    public List<CropView> adminCrops() {
        return cropRepository.listAll().stream().map(FarmViewAssembler::toCropView).toList();
    }

    @Override
    public CropView createCrop(CropSaveCommand command) {
        cropRepository.findByCode(command.getCropCode()).ifPresent(existing -> {
            throw FarmErrorCode.exception(FarmErrorCode.CROP_CODE_CONFLICT);
        });
        Crop crop = new Crop();
        apply(crop, command, true);
        cropRepository.insert(crop);
        return FarmViewAssembler.toCropView(crop);
    }

    @Override
    public CropView updateCrop(Long id, CropSaveCommand command) {
        Crop crop = requireCrop(id);
        if (!crop.getCropCode().equals(command.getCropCode())
                && cropRepository.findByCode(command.getCropCode()).isPresent()) {
            throw FarmErrorCode.exception(FarmErrorCode.CROP_CODE_CONFLICT);
        }
        apply(crop, command, false);
        cropRepository.update(crop);
        return FarmViewAssembler.toCropView(crop);
    }

    @Override
    public CropView changeEnabled(Long id, boolean enabled) {
        Crop crop = requireCrop(id);
        crop.setEnabled(enabled);
        cropRepository.update(crop);
        return FarmViewAssembler.toCropView(crop);
    }

    @Override
    public void deleteCrop(Long id) {
        requireCrop(id);
        cropRepository.deleteById(id);
    }

    /**
     * 加载作物目录并注入农场。
     *
     * @param userId 用户 ID
     * @param crops 作物目录
     * @return 玩家农场（不存在时建立空档案）
     */
    private PlayerFarm requireFarm(Long userId, List<Crop> crops) {
        PlayerFarm farm = farmRepository.findByUserId(userId).orElseGet(() -> {
            PlayerFarm created = PlayerFarm.empty(userId);
            try {
                farmRepository.insert(created);
                return created;
            } catch (DuplicateKeyException exception) {
                // 多标签页同时首次进入：另一个请求已建立档案，回读即可
                return farmRepository.findByUserId(userId)
                        .orElseThrow(() -> FarmErrorCode.exception(FarmErrorCode.VERSION_CONFLICT));
            }
        });
        farm.attachCatalog(catalogOf(crops));
        return farm;
    }

    /**
     * 加载其他玩家的农场（不自动建档）。
     *
     * @param playerId 玩家 ID
     * @param crops 作物目录
     * @return 玩家农场
     */
    private PlayerFarm requireOtherFarm(Long playerId, List<Crop> crops) {
        PlayerFarm farm = farmRepository.findByUserId(playerId)
                .orElseThrow(() -> FarmErrorCode.exception(FarmErrorCode.FARM_NOT_FOUND));
        farm.attachCatalog(catalogOf(crops));
        return farm;
    }

    /**
     * 校验操作对象不是自己。
     *
     * @param visitorId 当前访客 ID
     * @param ownerId 目标玩家 ID
     */
    private void ensureNotSelf(Long visitorId, Long ownerId) {
        if (ownerId == null) {
            throw FarmErrorCode.exception(FarmErrorCode.FARM_NOT_FOUND);
        }
        if (ownerId.equals(visitorId)) {
            throw FarmErrorCode.exception(FarmErrorCode.OWN_FARM_NOT_ALLOWED);
        }
    }

    /**
     * 当天零点（用于每日次数统计）。
     *
     * @param now 当前时间
     * @return 当天零点
     */
    private LocalDateTime startOfDay(LocalDateTime now) {
        return now.toLocalDate().atStartOfDay();
    }

    /**
     * 把作物列表转成以编码为键的目录。
     *
     * @param crops 作物列表
     * @return 作物目录
     */
    private Map<String, Crop> catalogOf(List<Crop> crops) {
        Map<String, Crop> catalog = new LinkedHashMap<>();
        for (Crop crop : crops) {
            catalog.put(crop.getCropCode(), crop);
        }
        return catalog;
    }

    /**
     * 把导入命令映射为领域旧菜畦。
     *
     * @param commands 命令列表
     * @return 领域旧菜畦
     */
    private List<LegacyPlot> toLegacyPlots(List<ImportPlotCommand> commands) {
        if (commands == null) {
            return List.of();
        }
        List<LegacyPlot> plots = new ArrayList<>(commands.size());
        for (ImportPlotCommand command : commands) {
            LocalDateTime plantedAt = null;
            if (command.getPlantedAt() != null && command.getPlantedAt() > 0) {
                plantedAt = LocalDateTime.ofInstant(Instant.ofEpochMilli(command.getPlantedAt()),
                        ZoneId.systemDefault());
            }
            plots.add(new LegacyPlot(command.getIndex(), command.getCropCode(), plantedAt,
                    command.isWatered()));
        }
        return plots;
    }

    /**
     * 校验客户端期望版本。
     *
     * @param farm 农场
     * @param expected 期望版本
     */
    private void ensureVersion(PlayerFarm farm, long expected) {
        if (farm.getVersion() != expected) {
            throw FarmErrorCode.exception(FarmErrorCode.VERSION_CONFLICT);
        }
    }

    /**
     * 保存聚合，冲突时抛出业务异常。
     *
     * @param farm 农场
     * @param expected 期望版本
     */
    private void persist(PlayerFarm farm, long expected) {
        if (!farmRepository.save(farm, expected)) {
            throw FarmErrorCode.exception(FarmErrorCode.VERSION_CONFLICT);
        }
    }

    /**
     * 按主键加载作物。
     *
     * @param id 作物主键
     * @return 作物
     */
    private Crop requireCrop(Long id) {
        if (id == null) {
            throw FarmErrorCode.exception(FarmErrorCode.CROP_NOT_FOUND);
        }
        return cropRepository.findById(id)
                .orElseThrow(() -> FarmErrorCode.exception(FarmErrorCode.CROP_NOT_FOUND));
    }

    /**
     * 把命令写入作物。
     *
     * @param crop 作物
     * @param command 命令
     * @param create 是否新建
     */
    private void apply(Crop crop, CropSaveCommand command, boolean create) {
        crop.setCropCode(command.getCropCode());
        crop.setNameZh(command.getNameZh().trim());
        crop.setNameEn(command.getNameEn().trim());
        crop.setSeason(command.getSeason());
        crop.setGrowSeconds(command.getGrowSeconds());
        crop.setWaterBoost(command.getWaterBoost());
        crop.setYieldAmount(command.getYieldAmount());
        crop.setLeafColor(command.getLeafColor());
        crop.setRipeColor(command.getRipeColor());
        crop.setPlantHeight(command.getPlantHeight());
        crop.setStemWidth(command.getStemWidth());
        crop.setLeafCount(command.getLeafCount());
        crop.setLeafWidth(command.getLeafWidth());
        crop.setLeafLength(command.getLeafLength());
        crop.setFruitSize(command.getFruitSize());
        crop.setIconUrl(StringUtils.hasText(command.getIconUrl()) ? command.getIconUrl().trim() : null);
        crop.setDescription(StringUtils.hasText(command.getDescription())
                ? command.getDescription().trim() : null);
        if (create) {
            crop.setEnabled(command.getEnabled() == null || command.getEnabled());
            crop.setSortNo(command.getSortNo() == null ? 1 : command.getSortNo());
        } else {
            if (command.getEnabled() != null) {
                crop.setEnabled(command.getEnabled());
            }
            if (command.getSortNo() != null) {
                crop.setSortNo(command.getSortNo());
            }
        }
    }
}
