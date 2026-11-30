package com.bluewhale.erp.finance.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.finance.domain.model.AssetDepreciation;
import com.bluewhale.erp.finance.domain.model.FinanceStatus;
import com.bluewhale.erp.finance.domain.model.FixedAsset;
import com.bluewhale.erp.finance.domain.model.FixedAssetQuery;
import com.bluewhale.erp.finance.domain.repository.FixedAssetRepository;
import com.bluewhale.erp.finance.infrastructure.persistence.entity.AssetDepreciationEntity;
import com.bluewhale.erp.finance.infrastructure.persistence.entity.FixedAssetEntity;
import com.bluewhale.erp.finance.infrastructure.persistence.mapper.AssetDepreciationMapper;
import com.bluewhale.erp.finance.infrastructure.persistence.mapper.FixedAssetMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 固定资产仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class FixedAssetRepositoryImpl implements FixedAssetRepository {

    private final FixedAssetMapper fixedAssetMapper;

    private final AssetDepreciationMapper depreciationMapper;

    @Override
    public List<FixedAsset> page(FixedAssetQuery query) {
        Page<FixedAssetEntity> page = fixedAssetMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(FixedAssetQuery query) {
        return fixedAssetMapper.selectCount(filter(query));
    }

    @Override
    public Optional<FixedAsset> findById(Long id) {
        return Optional.ofNullable(fixedAssetMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<FixedAsset> findByNo(String assetNo) {
        return Optional.ofNullable(fixedAssetMapper.selectOne(new LambdaQueryWrapper<FixedAssetEntity>()
                .eq(FixedAssetEntity::getAssetNo, assetNo)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(FixedAsset asset) {
        FixedAssetEntity entity = new FixedAssetEntity();
        fill(entity, asset);
        fixedAssetMapper.insert(entity);
        asset.setId(entity.getId());
    }

    @Override
    public void update(FixedAsset asset) {
        FixedAssetEntity entity = new FixedAssetEntity();
        entity.setId(asset.getId());
        fill(entity, asset);
        fixedAssetMapper.updateById(entity);
    }

    @Override
    public List<FixedAsset> listInUse() {
        return fixedAssetMapper.selectList(new LambdaQueryWrapper<FixedAssetEntity>()
                        .eq(FixedAssetEntity::getStatus, FinanceStatus.ASSET_IN_USE)
                        .orderByAsc(FixedAssetEntity::getAssetNo))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public boolean existsDepreciation(String periodCode) {
        return depreciationMapper.selectCount(new LambdaQueryWrapper<AssetDepreciationEntity>()
                .eq(AssetDepreciationEntity::getPeriodCode, periodCode)) > 0;
    }

    @Override
    public void insertDepreciation(AssetDepreciation depreciation) {
        AssetDepreciationEntity entity = new AssetDepreciationEntity();
        entity.setAssetId(depreciation.getAssetId());
        entity.setAssetNo(depreciation.getAssetNo());
        entity.setPeriodCode(depreciation.getPeriodCode());
        entity.setAmount(depreciation.getAmount());
        entity.setAccumulatedAfter(depreciation.getAccumulatedAfter());
        entity.setVoucherId(depreciation.getVoucherId());
        entity.setRemark(depreciation.getRemark());
        depreciationMapper.insert(entity);
        depreciation.setId(entity.getId());
    }

    @Override
    public List<AssetDepreciation> listDepreciations(Long assetId) {
        return depreciationMapper.selectList(new LambdaQueryWrapper<AssetDepreciationEntity>()
                        .eq(AssetDepreciationEntity::getAssetId, assetId)
                        .orderByDesc(AssetDepreciationEntity::getPeriodCode))
                .stream().map(this::toDomain).toList();
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<FixedAssetEntity> filter(FixedAssetQuery query) {
        LambdaQueryWrapper<FixedAssetEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(FixedAssetEntity::getAssetNo, query.getKeyword())
                    .or().like(FixedAssetEntity::getName, query.getKeyword())
                    .or().like(FixedAssetEntity::getDepartment, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(FixedAssetEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByDesc(FixedAssetEntity::getAcquisitionDate)
                .orderByDesc(FixedAssetEntity::getAssetNo);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private FixedAsset toDomain(FixedAssetEntity entity) {
        FixedAsset asset = new FixedAsset();
        asset.setId(entity.getId());
        asset.setAssetNo(entity.getAssetNo());
        asset.setName(entity.getName());
        asset.setCategory(entity.getCategory());
        asset.setDepartment(entity.getDepartment());
        asset.setLocation(entity.getLocation());
        asset.setAcquisitionDate(entity.getAcquisitionDate());
        asset.setOriginalCost(entity.getOriginalCost());
        asset.setSalvageRate(entity.getSalvageRate());
        asset.setUsefulLifeMonths(entity.getUsefulLifeMonths());
        asset.setAccumulatedDepreciation(entity.getAccumulatedDepreciation());
        asset.setNetBookValue(entity.getNetBookValue());
        asset.setStatus(entity.getStatus());
        asset.setFundingAccount(entity.getFundingAccount());
        asset.setDisposedDate(entity.getDisposedDate());
        asset.setDisposalAmount(entity.getDisposalAmount());
        asset.setRemark(entity.getRemark());
        return asset;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param asset 领域模型
     */
    private void fill(FixedAssetEntity entity, FixedAsset asset) {
        entity.setAssetNo(asset.getAssetNo());
        entity.setName(asset.getName());
        entity.setCategory(asset.getCategory());
        entity.setDepartment(asset.getDepartment());
        entity.setLocation(asset.getLocation());
        entity.setAcquisitionDate(asset.getAcquisitionDate());
        entity.setOriginalCost(asset.getOriginalCost());
        entity.setSalvageRate(asset.getSalvageRate());
        entity.setUsefulLifeMonths(asset.getUsefulLifeMonths());
        entity.setAccumulatedDepreciation(asset.getAccumulatedDepreciation());
        entity.setNetBookValue(asset.getNetBookValue());
        entity.setStatus(asset.getStatus());
        entity.setFundingAccount(asset.getFundingAccount());
        entity.setDisposedDate(asset.getDisposedDate());
        entity.setDisposalAmount(asset.getDisposalAmount());
        entity.setRemark(asset.getRemark());
    }

    /**
     * 折旧记录实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private AssetDepreciation toDomain(AssetDepreciationEntity entity) {
        AssetDepreciation depreciation = new AssetDepreciation();
        depreciation.setId(entity.getId());
        depreciation.setAssetId(entity.getAssetId());
        depreciation.setAssetNo(entity.getAssetNo());
        depreciation.setPeriodCode(entity.getPeriodCode());
        depreciation.setAmount(entity.getAmount());
        depreciation.setAccumulatedAfter(entity.getAccumulatedAfter());
        depreciation.setVoucherId(entity.getVoucherId());
        depreciation.setRemark(entity.getRemark());
        return depreciation;
    }
}
