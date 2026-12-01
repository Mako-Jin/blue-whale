package com.bluewhale.erp.qc.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.model.SparePart;
import com.bluewhale.erp.qc.domain.repository.SparePartRepository;
import com.bluewhale.erp.qc.infrastructure.persistence.entity.SparePartEntity;
import com.bluewhale.erp.qc.infrastructure.persistence.mapper.SparePartMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 设备备件仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class SparePartRepositoryImpl implements SparePartRepository {

    private final SparePartMapper sparePartMapper;

    @Override
    public List<SparePart> page(QcQuery query) {
        Page<SparePartEntity> page = sparePartMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(QcQuery query) {
        return sparePartMapper.selectCount(filter(query));
    }

    @Override
    public Optional<SparePart> findBySpareNo(String spareNo) {
        SparePartEntity entity = sparePartMapper.selectOne(new LambdaQueryWrapper<SparePartEntity>()
                .eq(SparePartEntity::getSpareNo, spareNo)
                .last("limit 1"));
        return entity == null ? Optional.empty() : Optional.of(toDomain(entity));
    }

    @Override
    public void insert(SparePart sparePart) {
        SparePartEntity entity = new SparePartEntity();
        fill(entity, sparePart);
        sparePartMapper.insert(entity);
        sparePart.setId(entity.getId());
    }

    @Override
    public void update(SparePart sparePart) {
        SparePartEntity entity = new SparePartEntity();
        entity.setId(sparePart.getId());
        entity.setName(sparePart.getName());
        entity.setSpec(sparePart.getSpec());
        entity.setUnit(sparePart.getUnit());
        entity.setEquipmentNo(sparePart.getEquipmentNo());
        entity.setStockQty(sparePart.getStockQty());
        entity.setMinQty(sparePart.getMinQty());
        entity.setLocation(sparePart.getLocation());
        entity.setRemark(sparePart.getRemark());
        sparePartMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<SparePartEntity> filter(QcQuery query) {
        LambdaQueryWrapper<SparePartEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(SparePartEntity::getSpareNo, query.getKeyword())
                    .or().like(SparePartEntity::getName, query.getKeyword())
                    .or().like(SparePartEntity::getSpec, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getEquipmentNo())) {
            wrapper.eq(SparePartEntity::getEquipmentNo, query.getEquipmentNo());
        }
        return wrapper.orderByAsc(SparePartEntity::getSpareNo);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private SparePart toDomain(SparePartEntity entity) {
        SparePart sparePart = new SparePart();
        sparePart.setId(entity.getId());
        sparePart.setSpareNo(entity.getSpareNo());
        sparePart.setName(entity.getName());
        sparePart.setSpec(entity.getSpec());
        sparePart.setUnit(entity.getUnit());
        sparePart.setEquipmentNo(entity.getEquipmentNo());
        sparePart.setStockQty(entity.getStockQty());
        sparePart.setMinQty(entity.getMinQty());
        sparePart.setLocation(entity.getLocation());
        sparePart.setRemark(entity.getRemark());
        return sparePart;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param sparePart 备件
     */
    private void fill(SparePartEntity entity, SparePart sparePart) {
        entity.setSpareNo(sparePart.getSpareNo());
        entity.setName(sparePart.getName());
        entity.setSpec(sparePart.getSpec());
        entity.setUnit(sparePart.getUnit());
        entity.setEquipmentNo(sparePart.getEquipmentNo());
        entity.setStockQty(sparePart.getStockQty());
        entity.setMinQty(sparePart.getMinQty());
        entity.setLocation(sparePart.getLocation());
        entity.setRemark(sparePart.getRemark());
    }
}
