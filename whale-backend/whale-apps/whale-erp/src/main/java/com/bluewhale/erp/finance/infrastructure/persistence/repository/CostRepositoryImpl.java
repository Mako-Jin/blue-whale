package com.bluewhale.erp.finance.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.finance.domain.model.CostAllocationResult;
import com.bluewhale.erp.finance.domain.model.CostCollection;
import com.bluewhale.erp.finance.domain.model.CostCollectionQuery;
import com.bluewhale.erp.finance.domain.repository.CostRepository;
import com.bluewhale.erp.finance.infrastructure.persistence.entity.CostAllocationEntity;
import com.bluewhale.erp.finance.infrastructure.persistence.entity.CostCollectionEntity;
import com.bluewhale.erp.finance.infrastructure.persistence.mapper.CostAllocationMapper;
import com.bluewhale.erp.finance.infrastructure.persistence.mapper.CostCollectionMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 成本核算仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class CostRepositoryImpl implements CostRepository {

    private final CostCollectionMapper collectionMapper;

    private final CostAllocationMapper allocationMapper;

    @Override
    public List<CostCollection> pageCollections(CostCollectionQuery query) {
        Page<CostCollectionEntity> page = collectionMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)),
                filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long countCollections(CostCollectionQuery query) {
        return collectionMapper.selectCount(filter(query));
    }

    @Override
    public Optional<CostCollection> findCollection(String periodCode, String costCenter, String costType) {
        return Optional.ofNullable(collectionMapper.selectOne(new LambdaQueryWrapper<CostCollectionEntity>()
                .eq(CostCollectionEntity::getPeriodCode, periodCode)
                .eq(CostCollectionEntity::getCostCenter, costCenter)
                .eq(CostCollectionEntity::getCostType, costType)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insertCollection(CostCollection collection) {
        CostCollectionEntity entity = new CostCollectionEntity();
        fill(entity, collection);
        collectionMapper.insert(entity);
        collection.setId(entity.getId());
    }

    @Override
    public void updateCollection(CostCollection collection) {
        CostCollectionEntity entity = new CostCollectionEntity();
        entity.setId(collection.getId());
        fill(entity, collection);
        collectionMapper.updateById(entity);
    }

    @Override
    public List<CostCollection> listCollections(String periodCode) {
        return collectionMapper.selectList(new LambdaQueryWrapper<CostCollectionEntity>()
                        .eq(CostCollectionEntity::getPeriodCode, periodCode)
                        .orderByAsc(CostCollectionEntity::getCostCenter)
                        .orderByAsc(CostCollectionEntity::getCostType))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public boolean existsAllocation(String periodCode) {
        return allocationMapper.selectCount(new LambdaQueryWrapper<CostAllocationEntity>()
                .eq(CostAllocationEntity::getPeriodCode, periodCode)) > 0;
    }

    @Override
    public void insertAllocations(List<CostAllocationResult> results) {
        for (CostAllocationResult result : results) {
            CostAllocationEntity entity = new CostAllocationEntity();
            entity.setPeriodCode(result.getPeriodCode());
            entity.setProductItemId(result.getProductItemId());
            entity.setProductCode(result.getProductCode());
            entity.setProductName(result.getProductName());
            entity.setQuantity(result.getQuantity());
            entity.setWeightRatio(result.getWeightRatio());
            entity.setMaterialCost(result.getMaterialCost());
            entity.setLaborCost(result.getLaborCost());
            entity.setOverheadCost(result.getOverheadCost());
            entity.setTotalCost(result.getTotalCost());
            entity.setUnitCost(result.getUnitCost());
            entity.setStandardUnitCost(result.getStandardUnitCost());
            entity.setVariance(result.getVariance());
            allocationMapper.insert(entity);
            result.setId(entity.getId());
        }
    }

    @Override
    public List<CostAllocationResult> listAllocations(String periodCode) {
        return allocationMapper.selectList(new LambdaQueryWrapper<CostAllocationEntity>()
                        .eq(CostAllocationEntity::getPeriodCode, periodCode)
                        .orderByAsc(CostAllocationEntity::getProductCode))
                .stream().map(this::toDomain).toList();
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<CostCollectionEntity> filter(CostCollectionQuery query) {
        LambdaQueryWrapper<CostCollectionEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getPeriodCode())) {
            wrapper.eq(CostCollectionEntity::getPeriodCode, query.getPeriodCode());
        }
        if (StringUtils.hasText(query.getCostCenter())) {
            wrapper.like(CostCollectionEntity::getCostCenter, query.getCostCenter());
        }
        if (StringUtils.hasText(query.getCostType())) {
            wrapper.eq(CostCollectionEntity::getCostType, query.getCostType());
        }
        return wrapper.orderByDesc(CostCollectionEntity::getPeriodCode)
                .orderByAsc(CostCollectionEntity::getCostCenter)
                .orderByAsc(CostCollectionEntity::getCostType);
    }

    /**
     * 归集实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private CostCollection toDomain(CostCollectionEntity entity) {
        CostCollection collection = new CostCollection();
        collection.setId(entity.getId());
        collection.setPeriodCode(entity.getPeriodCode());
        collection.setCostCenter(entity.getCostCenter());
        collection.setCostType(entity.getCostType());
        collection.setAmount(entity.getAmount());
        collection.setRemark(entity.getRemark());
        return collection;
    }

    /**
     * 归集领域模型写入实体。
     *
     * @param entity     实体
     * @param collection 领域模型
     */
    private void fill(CostCollectionEntity entity, CostCollection collection) {
        entity.setPeriodCode(collection.getPeriodCode());
        entity.setCostCenter(collection.getCostCenter());
        entity.setCostType(collection.getCostType());
        entity.setAmount(collection.getAmount());
        entity.setRemark(collection.getRemark());
    }

    /**
     * 分摊实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private CostAllocationResult toDomain(CostAllocationEntity entity) {
        CostAllocationResult result = new CostAllocationResult();
        result.setId(entity.getId());
        result.setPeriodCode(entity.getPeriodCode());
        result.setProductItemId(entity.getProductItemId());
        result.setProductCode(entity.getProductCode());
        result.setProductName(entity.getProductName());
        result.setQuantity(entity.getQuantity());
        result.setWeightRatio(entity.getWeightRatio());
        result.setMaterialCost(entity.getMaterialCost());
        result.setLaborCost(entity.getLaborCost());
        result.setOverheadCost(entity.getOverheadCost());
        result.setTotalCost(entity.getTotalCost());
        result.setUnitCost(entity.getUnitCost());
        result.setStandardUnitCost(entity.getStandardUnitCost());
        result.setVariance(entity.getVariance());
        return result;
    }
}
