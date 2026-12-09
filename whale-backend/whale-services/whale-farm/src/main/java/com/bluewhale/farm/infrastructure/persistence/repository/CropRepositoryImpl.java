package com.bluewhale.farm.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.farm.domain.model.Crop;
import com.bluewhale.farm.domain.repository.CropRepository;
import com.bluewhale.farm.infrastructure.persistence.entity.CropEntity;
import com.bluewhale.farm.infrastructure.persistence.mapper.CropMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * 作物目录仓储实现（MyBatis-Plus，平台级共享）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class CropRepositoryImpl implements CropRepository {

    private final CropMapper cropMapper;

    @Override
    public List<Crop> listAll() {
        return cropMapper.selectList(new LambdaQueryWrapper<CropEntity>()
                        .orderByAsc(CropEntity::getSortNo)
                        .orderByAsc(CropEntity::getId))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public List<Crop> listEnabled() {
        return cropMapper.selectList(new LambdaQueryWrapper<CropEntity>()
                        .eq(CropEntity::getEnabled, 1)
                        .orderByAsc(CropEntity::getSortNo)
                        .orderByAsc(CropEntity::getId))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public Optional<Crop> findByCode(String cropCode) {
        return Optional.ofNullable(cropMapper.selectOne(new LambdaQueryWrapper<CropEntity>()
                .eq(CropEntity::getCropCode, cropCode))).map(this::toDomain);
    }

    @Override
    public Optional<Crop> findById(Long id) {
        return Optional.ofNullable(cropMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public void insert(Crop crop) {
        CropEntity entity = new CropEntity();
        fill(entity, crop);
        cropMapper.insert(entity);
        crop.setId(entity.getId());
        crop.setCreateTime(entity.getCreateTime());
        crop.setUpdateTime(entity.getUpdateTime());
    }

    @Override
    public void update(Crop crop) {
        CropEntity entity = new CropEntity();
        entity.setId(crop.getId());
        fill(entity, crop);
        cropMapper.updateById(entity);
    }

    @Override
    public void deleteById(Long id) {
        cropMapper.deleteById(id);
    }

    /**
     * 实体转领域对象。
     *
     * @param entity 实体
     * @return 作物
     */
    private Crop toDomain(CropEntity entity) {
        Crop crop = new Crop();
        crop.setId(entity.getId());
        crop.setCropCode(entity.getCropCode());
        crop.setNameZh(entity.getNameZh());
        crop.setNameEn(entity.getNameEn());
        crop.setSeason(entity.getSeason() == null ? 0 : entity.getSeason());
        crop.setGrowSeconds(entity.getGrowSeconds() == null ? 0 : entity.getGrowSeconds());
        crop.setWaterBoost(entity.getWaterBoost() == null ? 0 : entity.getWaterBoost());
        crop.setYieldAmount(entity.getYieldAmount() == null ? 0 : entity.getYieldAmount());
        crop.setLeafColor(entity.getLeafColor());
        crop.setRipeColor(entity.getRipeColor());
        crop.setPlantHeight(entity.getPlantHeight() == null ? 0.55 : entity.getPlantHeight());
        crop.setStemWidth(entity.getStemWidth() == null ? 0.07 : entity.getStemWidth());
        crop.setLeafCount(entity.getLeafCount() == null ? 3 : entity.getLeafCount());
        crop.setLeafWidth(entity.getLeafWidth() == null ? 0.16 : entity.getLeafWidth());
        crop.setLeafLength(entity.getLeafLength() == null ? 0.38 : entity.getLeafLength());
        crop.setFruitSize(entity.getFruitSize() == null ? 0.0 : entity.getFruitSize());
        crop.setIconUrl(entity.getIconUrl());
        crop.setEnabled(entity.getEnabled() != null && entity.getEnabled() == 1);
        crop.setSortNo(entity.getSortNo() == null ? 0 : entity.getSortNo());
        crop.setDescription(entity.getDescription());
        crop.setCreateTime(entity.getCreateTime());
        crop.setUpdateTime(entity.getUpdateTime());
        return crop;
    }

    /**
     * 领域对象写入实体。
     *
     * @param entity 实体
     * @param crop 作物
     */
    private void fill(CropEntity entity, Crop crop) {
        entity.setCropCode(crop.getCropCode());
        entity.setNameZh(crop.getNameZh());
        entity.setNameEn(crop.getNameEn());
        entity.setSeason(crop.getSeason());
        entity.setGrowSeconds(crop.getGrowSeconds());
        entity.setWaterBoost(crop.getWaterBoost());
        entity.setYieldAmount(crop.getYieldAmount());
        entity.setLeafColor(crop.getLeafColor());
        entity.setRipeColor(crop.getRipeColor());
        entity.setPlantHeight(crop.getPlantHeight());
        entity.setStemWidth(crop.getStemWidth());
        entity.setLeafCount(crop.getLeafCount());
        entity.setLeafWidth(crop.getLeafWidth());
        entity.setLeafLength(crop.getLeafLength());
        entity.setFruitSize(crop.getFruitSize());
        entity.setIconUrl(crop.getIconUrl());
        entity.setEnabled(crop.isEnabled() ? 1 : 0);
        entity.setSortNo(crop.getSortNo());
        entity.setDescription(crop.getDescription());
    }
}
