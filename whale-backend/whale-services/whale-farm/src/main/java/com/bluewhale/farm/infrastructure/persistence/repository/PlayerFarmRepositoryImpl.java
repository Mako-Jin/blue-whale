package com.bluewhale.farm.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.bluewhale.farm.domain.model.PlayerFarm;
import com.bluewhale.farm.domain.model.Plot;
import com.bluewhale.farm.domain.repository.PlayerFarmRepository;
import com.bluewhale.farm.infrastructure.persistence.entity.FarmPlotEntity;
import com.bluewhale.farm.infrastructure.persistence.entity.FarmProfileEntity;
import com.bluewhale.farm.infrastructure.persistence.mapper.FarmPlotMapper;
import com.bluewhale.farm.infrastructure.persistence.mapper.FarmProfileMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * 玩家农场仓储实现（MyBatis-Plus）。
 *
 * <p>档案行承担聚合版本号；写操作用 {@code version = expectedVersion} 做乐观更新，
 * 避免两个客户端同时操作同一块地时互相覆盖。</p>
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class PlayerFarmRepositoryImpl implements PlayerFarmRepository {

    /** Jackson 3 JSON 映射器（无状态复用） */
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final FarmProfileMapper profileMapper;

    private final FarmPlotMapper plotMapper;

    @Override
    public Optional<PlayerFarm> findByUserId(Long userId) {
        FarmProfileEntity profile = profileMapper.selectOne(new LambdaQueryWrapper<FarmProfileEntity>()
                .eq(FarmProfileEntity::getUserId, userId));
        if (profile == null) {
            return Optional.empty();
        }
        PlayerFarm farm = PlayerFarm.empty(userId);
        farm.setId(profile.getId());
        farm.setVersion(profile.getVersion() == null ? 1 : profile.getVersion());
        farm.setGranary(readGranary(profile.getGranaryJson()));
        farm.setAlbum(readAlbum(profile.getAlbumJson()));
        List<FarmPlotEntity> rows = plotMapper.selectList(new LambdaQueryWrapper<FarmPlotEntity>()
                .eq(FarmPlotEntity::getUserId, userId)
                .orderByAsc(FarmPlotEntity::getPlotIndex));
        for (FarmPlotEntity row : rows) {
            int index = row.getPlotIndex() == null ? -1 : row.getPlotIndex();
            if (index < 0 || index >= PlayerFarm.PLOT_COUNT) {
                continue;
            }
            farm.getPlots().set(index, toDomain(row, index));
        }
        return Optional.of(farm);
    }

    @Override
    public void insert(PlayerFarm farm) {
        FarmProfileEntity profile = new FarmProfileEntity();
        profile.setUserId(farm.getUserId());
        profile.setGranaryJson(writeJson(farm.getGranary()));
        profile.setAlbumJson(writeJson(new ArrayList<>(farm.getAlbum())));
        profile.setVersion(farm.getVersion());
        profileMapper.insert(profile);
        farm.setId(profile.getId());
        for (Plot plot : farm.getPlots()) {
            if (!plot.isEmpty()) {
                insertPlot(farm.getUserId(), plot);
            }
        }
    }

    @Override
    public boolean save(PlayerFarm farm, long expectedVersion) {
        FarmProfileEntity profile = new FarmProfileEntity();
        profile.setGranaryJson(writeJson(farm.getGranary()));
        profile.setAlbumJson(writeJson(new ArrayList<>(farm.getAlbum())));
        profile.setVersion(farm.getVersion());
        int rows = profileMapper.update(profile, new LambdaUpdateWrapper<FarmProfileEntity>()
                .eq(FarmProfileEntity::getId, farm.getId())
                .eq(FarmProfileEntity::getVersion, expectedVersion));
        if (rows == 0) {
            return false;
        }
        for (Plot plot : farm.getPlots()) {
            syncPlot(farm.getUserId(), plot);
        }
        return true;
    }

    @Override
    public void updateGrowth(PlayerFarm farm) {
        for (Plot plot : farm.getPlots()) {
            if (plot.getId() == null || plot.isEmpty()) {
                continue;
            }
            plotMapper.update(null, new LambdaUpdateWrapper<FarmPlotEntity>()
                    .eq(FarmPlotEntity::getId, plot.getId())
                    .set(FarmPlotEntity::getGrowthMs, plot.getGrowthMs())
                    .set(FarmPlotEntity::getLastGrowAt, plot.getLastGrowAt()));
        }
    }

    @Override
    public List<Long> listRecentUserIds(Long excludeUserId, int limit) {
        int bounded = Math.max(1, Math.min(limit, 50));
        List<FarmProfileEntity> profiles = profileMapper.selectList(
                new LambdaQueryWrapper<FarmProfileEntity>()
                        .ne(FarmProfileEntity::getUserId, excludeUserId)
                        .orderByDesc(FarmProfileEntity::getUpdateTime)
                        .last("LIMIT " + bounded));
        List<Long> userIds = new ArrayList<>(profiles.size());
        for (FarmProfileEntity profile : profiles) {
            if (profile.getUserId() != null) {
                userIds.add(profile.getUserId());
            }
        }
        return userIds;
    }

    /**
     * 同步一块菜畦：新种插入、收获删除、其余更新。
     *
     * @param userId 用户 ID
     * @param plot 菜畦
     */
    private void syncPlot(Long userId, Plot plot) {
        if (plot.getId() == null && !plot.isEmpty()) {
            insertPlot(userId, plot);
            return;
        }
        if (plot.getId() == null) {
            return;
        }
        if (plot.isEmpty()) {
            plotMapper.deleteById(plot.getId());
            plot.setId(null);
            return;
        }
        FarmPlotEntity entity = toEntity(userId, plot);
        entity.setId(plot.getId());
        plotMapper.updateById(entity);
    }

    /**
     * 插入一块已种菜畦并回填主键。
     *
     * <p>同一槽位可能留有上一季的逻辑删除行（唯一键不含 deleted），先找回并恢复，
     * 避免 {@code Duplicate entry} 把再次播种打成 500。</p>
     *
     * @param userId 用户 ID
     * @param plot 菜畦
     */
    private void insertPlot(Long userId, Plot plot) {
        FarmPlotEntity existing = plotMapper.findAnyBySlot(userId, plot.getIndex());
        if (existing != null) {
            FarmPlotEntity entity = toEntity(userId, plot);
            entity.setId(existing.getId());
            plotMapper.restore(entity);
            plot.setId(existing.getId());
            return;
        }
        FarmPlotEntity entity = toEntity(userId, plot);
        plotMapper.insert(entity);
        plot.setId(entity.getId());
    }

    /**
     * 领域菜畦转实体。
     *
     * @param userId 用户 ID
     * @param plot 菜畦
     * @return 实体
     */
    private FarmPlotEntity toEntity(Long userId, Plot plot) {
        FarmPlotEntity entity = new FarmPlotEntity();
        entity.setUserId(userId);
        entity.setPlotIndex(plot.getIndex());
        entity.setCropCode(plot.getCropCode());
        entity.setPlantedAt(plot.getPlantedAt());
        entity.setWateredAt(plot.getWateredAt());
        entity.setStolenAmount(plot.getStolenAmount());
        entity.setStolenBy(plot.getStolenBy());
        entity.setHelpedWateredAt(plot.getHelpedWateredAt());
        entity.setHelpedWateredBy(plot.getHelpedWateredBy());
        entity.setGrowthMs(plot.getGrowthMs());
        entity.setLastGrowAt(plot.getLastGrowAt());
        entity.setVersion(plot.getVersion());
        return entity;
    }

    /**
     * 实体转领域菜畦。
     *
     * @param entity 实体
     * @param index 菜畦下标
     * @return 菜畦
     */
    private Plot toDomain(FarmPlotEntity entity, int index) {
        Plot plot = new Plot();
        plot.setId(entity.getId());
        plot.setIndex(index);
        plot.setCropCode(entity.getCropCode());
        plot.setPlantedAt(entity.getPlantedAt());
        plot.setWateredAt(entity.getWateredAt());
        plot.setStolenAmount(entity.getStolenAmount() == null ? 0 : entity.getStolenAmount());
        plot.setStolenBy(entity.getStolenBy());
        plot.setHelpedWateredAt(entity.getHelpedWateredAt());
        plot.setHelpedWateredBy(entity.getHelpedWateredBy());
        plot.setGrowthMs(entity.getGrowthMs() == null ? 0 : entity.getGrowthMs());
        plot.setLastGrowAt(entity.getLastGrowAt());
        plot.setVersion(entity.getVersion() == null ? 0 : entity.getVersion());
        return plot;
    }

    /**
     * 解析粮仓 JSON。
     *
     * @param json JSON 文本
     * @return 粮仓；非法时返回空表
     */
    private Map<String, Integer> readGranary(String json) {
        if (json == null || json.isBlank()) {
            return new LinkedHashMap<>();
        }
        try {
            return JSON.readValue(json, new TypeReference<LinkedHashMap<String, Integer>>() {
            });
        } catch (Exception exception) {
            return new LinkedHashMap<>();
        }
    }

    /**
     * 解析农事册 JSON。
     *
     * @param json JSON 文本
     * @return 农事册；非法时返回空集
     */
    private java.util.Set<String> readAlbum(String json) {
        if (json == null || json.isBlank()) {
            return new LinkedHashSet<>();
        }
        try {
            List<String> codes = JSON.readValue(json, new TypeReference<List<String>>() {
            });
            return new LinkedHashSet<>(codes);
        } catch (Exception exception) {
            return new LinkedHashSet<>();
        }
    }

    /**
     * 序列化为 JSON。
     *
     * @param value 任意值
     * @return JSON 文本
     */
    private String writeJson(Object value) {
        return JSON.writeValueAsString(value);
    }
}
