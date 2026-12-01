package com.bluewhale.erp.qc.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.qc.domain.model.QcQuery;
import com.bluewhale.erp.qc.domain.model.SpcSample;
import com.bluewhale.erp.qc.domain.repository.SpcSampleRepository;
import com.bluewhale.erp.qc.infrastructure.persistence.entity.SpcSampleEntity;
import com.bluewhale.erp.qc.infrastructure.persistence.mapper.SpcSampleMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.util.List;

/**
 * SPC 过程能力样本仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class SpcSampleRepositoryImpl implements SpcSampleRepository {

    private final SpcSampleMapper spcSampleMapper;

    @Override
    public List<SpcSample> page(QcQuery query) {
        Page<SpcSampleEntity> page = spcSampleMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(QcQuery query) {
        return spcSampleMapper.selectCount(filter(query));
    }

    @Override
    public List<SpcSample> listInRange(String itemCode, String characteristic, String equipmentNo,
                                       LocalDate from, LocalDate to) {
        LambdaQueryWrapper<SpcSampleEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(itemCode)) {
            wrapper.eq(SpcSampleEntity::getItemCode, itemCode.trim());
        }
        if (StringUtils.hasText(characteristic)) {
            wrapper.eq(SpcSampleEntity::getCharacteristic, characteristic.trim());
        }
        if (StringUtils.hasText(equipmentNo)) {
            wrapper.eq(SpcSampleEntity::getEquipmentNo, equipmentNo.trim());
        }
        wrapper.ge(SpcSampleEntity::getMeasureDate, from)
                .le(SpcSampleEntity::getMeasureDate, to)
                .orderByAsc(SpcSampleEntity::getItemCode)
                .orderByAsc(SpcSampleEntity::getCharacteristic)
                .orderByAsc(SpcSampleEntity::getMeasureDate)
                .orderByAsc(SpcSampleEntity::getSampleNo);
        return spcSampleMapper.selectList(wrapper).stream().map(this::toDomain).toList();
    }

    @Override
    public void insert(SpcSample sample) {
        SpcSampleEntity entity = new SpcSampleEntity();
        entity.setItemCode(sample.getItemCode());
        entity.setItemName(sample.getItemName());
        entity.setCharacteristic(sample.getCharacteristic());
        entity.setEquipmentNo(sample.getEquipmentNo());
        entity.setUsl(sample.getUsl());
        entity.setLsl(sample.getLsl());
        entity.setTargetValue(sample.getTargetValue());
        entity.setMeasuredValue(sample.getMeasuredValue());
        entity.setMeasureDate(sample.getMeasureDate());
        entity.setSampleNo(sample.getSampleNo());
        entity.setOperator(sample.getOperator());
        entity.setRemark(sample.getRemark());
        spcSampleMapper.insert(entity);
        sample.setId(entity.getId());
    }

    /**
     * 构建分页查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<SpcSampleEntity> filter(QcQuery query) {
        LambdaQueryWrapper<SpcSampleEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(SpcSampleEntity::getItemCode, query.getKeyword())
                    .or().like(SpcSampleEntity::getItemName, query.getKeyword())
                    .or().like(SpcSampleEntity::getCharacteristic, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getItemCode())) {
            wrapper.eq(SpcSampleEntity::getItemCode, query.getItemCode());
        }
        if (StringUtils.hasText(query.getEquipmentNo())) {
            wrapper.eq(SpcSampleEntity::getEquipmentNo, query.getEquipmentNo());
        }
        if (query.getFromDate() != null) {
            wrapper.ge(SpcSampleEntity::getMeasureDate, query.getFromDate());
        }
        if (query.getToDate() != null) {
            wrapper.le(SpcSampleEntity::getMeasureDate, query.getToDate());
        }
        return wrapper.orderByDesc(SpcSampleEntity::getMeasureDate)
                .orderByAsc(SpcSampleEntity::getItemCode)
                .orderByAsc(SpcSampleEntity::getSampleNo);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private SpcSample toDomain(SpcSampleEntity entity) {
        SpcSample sample = new SpcSample();
        sample.setId(entity.getId());
        sample.setItemCode(entity.getItemCode());
        sample.setItemName(entity.getItemName());
        sample.setCharacteristic(entity.getCharacteristic());
        sample.setEquipmentNo(entity.getEquipmentNo());
        sample.setUsl(entity.getUsl());
        sample.setLsl(entity.getLsl());
        sample.setTargetValue(entity.getTargetValue());
        sample.setMeasuredValue(entity.getMeasuredValue());
        sample.setMeasureDate(entity.getMeasureDate());
        sample.setSampleNo(entity.getSampleNo());
        sample.setOperator(entity.getOperator());
        sample.setRemark(entity.getRemark());
        return sample;
    }
}
