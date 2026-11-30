package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.SpecialDeduction;
import com.bluewhale.erp.hr.domain.repository.SpecialDeductionRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.SpecialDeductionEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.SpecialDeductionMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 专项附加扣除仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class SpecialDeductionRepositoryImpl implements SpecialDeductionRepository {

    private final SpecialDeductionMapper specialDeductionMapper;

    @Override
    public List<SpecialDeduction> page(HrQuery query) {
        Page<SpecialDeductionEntity> page = specialDeductionMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return specialDeductionMapper.selectCount(filter(query));
    }

    @Override
    public Optional<SpecialDeduction> findById(Long id) {
        return Optional.ofNullable(specialDeductionMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<SpecialDeduction> findByEmployeeAndType(String employeeNo, String deductionType) {
        return Optional.ofNullable(specialDeductionMapper.selectOne(
                new LambdaQueryWrapper<SpecialDeductionEntity>()
                        .eq(SpecialDeductionEntity::getEmployeeNo, employeeNo)
                        .eq(SpecialDeductionEntity::getDeductionType, deductionType)
                        .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public List<SpecialDeduction> listEnabled() {
        return specialDeductionMapper.selectList(new LambdaQueryWrapper<SpecialDeductionEntity>()
                        .eq(SpecialDeductionEntity::getStatus, HrStatus.DEDUCTION_ENABLED)
                        .orderByAsc(SpecialDeductionEntity::getEmployeeNo))
                .stream().map(this::toDomain).toList();
    }

    @Override
    public void insert(SpecialDeduction deduction) {
        SpecialDeductionEntity entity = new SpecialDeductionEntity();
        fill(entity, deduction);
        specialDeductionMapper.insert(entity);
        deduction.setId(entity.getId());
    }

    @Override
    public void update(SpecialDeduction deduction) {
        SpecialDeductionEntity entity = new SpecialDeductionEntity();
        entity.setId(deduction.getId());
        fill(entity, deduction);
        specialDeductionMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<SpecialDeductionEntity> filter(HrQuery query) {
        LambdaQueryWrapper<SpecialDeductionEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(SpecialDeductionEntity::getEmployeeNo, query.getKeyword())
                    .or().like(SpecialDeductionEntity::getRemark, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getEmployeeNo())) {
            wrapper.eq(SpecialDeductionEntity::getEmployeeNo, query.getEmployeeNo());
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(SpecialDeductionEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByAsc(SpecialDeductionEntity::getEmployeeNo)
                .orderByAsc(SpecialDeductionEntity::getDeductionType);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private SpecialDeduction toDomain(SpecialDeductionEntity entity) {
        SpecialDeduction deduction = new SpecialDeduction();
        deduction.setId(entity.getId());
        deduction.setEmployeeNo(entity.getEmployeeNo());
        deduction.setDeductionType(entity.getDeductionType());
        deduction.setMonthlyAmount(entity.getMonthlyAmount());
        deduction.setStatus(entity.getStatus());
        deduction.setRemark(entity.getRemark());
        return deduction;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity    实体
     * @param deduction 领域模型
     */
    private void fill(SpecialDeductionEntity entity, SpecialDeduction deduction) {
        entity.setEmployeeNo(deduction.getEmployeeNo());
        entity.setDeductionType(deduction.getDeductionType());
        entity.setMonthlyAmount(deduction.getMonthlyAmount());
        entity.setStatus(deduction.getStatus());
        entity.setRemark(deduction.getRemark());
    }
}
