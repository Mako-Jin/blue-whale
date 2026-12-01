package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.SalaryAdjustment;
import com.bluewhale.erp.hr.domain.repository.SalaryAdjustmentRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.SalaryAdjustmentEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.SalaryAdjustmentMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 绩效联动调薪建议仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class SalaryAdjustmentRepositoryImpl implements SalaryAdjustmentRepository {

    private final SalaryAdjustmentMapper salaryAdjustmentMapper;

    @Override
    public List<SalaryAdjustment> page(HrQuery query) {
        Page<SalaryAdjustmentEntity> page = salaryAdjustmentMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return salaryAdjustmentMapper.selectCount(filter(query));
    }

    @Override
    public Optional<SalaryAdjustment> findById(Long id) {
        return Optional.ofNullable(salaryAdjustmentMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<SalaryAdjustment> findByEmployeeAndYear(String employeeNo, int adjustYear) {
        return Optional.ofNullable(salaryAdjustmentMapper.selectOne(
                new LambdaQueryWrapper<SalaryAdjustmentEntity>()
                        .eq(SalaryAdjustmentEntity::getEmployeeNo, employeeNo)
                        .eq(SalaryAdjustmentEntity::getAdjustYear, adjustYear)
                        .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(SalaryAdjustment adjustment) {
        SalaryAdjustmentEntity entity = new SalaryAdjustmentEntity();
        fill(entity, adjustment);
        salaryAdjustmentMapper.insert(entity);
        adjustment.setId(entity.getId());
    }

    @Override
    public void update(SalaryAdjustment adjustment) {
        SalaryAdjustmentEntity entity = new SalaryAdjustmentEntity();
        entity.setId(adjustment.getId());
        entity.setStatus(adjustment.getStatus());
        salaryAdjustmentMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<SalaryAdjustmentEntity> filter(HrQuery query) {
        LambdaQueryWrapper<SalaryAdjustmentEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(SalaryAdjustmentEntity::getEmployeeNo, query.getKeyword())
                    .or().like(SalaryAdjustmentEntity::getEmployeeName, query.getKeyword())
                    .or().like(SalaryAdjustmentEntity::getCycleNo, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(SalaryAdjustmentEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByDesc(SalaryAdjustmentEntity::getAdjustYear)
                .orderByDesc(SalaryAdjustmentEntity::getId);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private SalaryAdjustment toDomain(SalaryAdjustmentEntity entity) {
        SalaryAdjustment adjustment = new SalaryAdjustment();
        adjustment.setId(entity.getId());
        adjustment.setEmployeeNo(entity.getEmployeeNo());
        adjustment.setEmployeeName(entity.getEmployeeName());
        adjustment.setCycleId(entity.getCycleId());
        adjustment.setCycleNo(entity.getCycleNo());
        adjustment.setAdjustYear(entity.getAdjustYear() == null ? 0 : entity.getAdjustYear());
        adjustment.setGrade(entity.getGrade());
        adjustment.setCurrentBaseSalary(entity.getCurrentBaseSalary());
        adjustment.setAdjustRatio(entity.getAdjustRatio());
        adjustment.setAdjustAmount(entity.getAdjustAmount());
        adjustment.setNewBaseSalary(entity.getNewBaseSalary());
        adjustment.setStatus(entity.getStatus());
        adjustment.setEffectiveDate(entity.getEffectiveDate());
        adjustment.setRemark(entity.getRemark());
        return adjustment;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity     实体
     * @param adjustment 领域模型
     */
    private void fill(SalaryAdjustmentEntity entity, SalaryAdjustment adjustment) {
        entity.setEmployeeNo(adjustment.getEmployeeNo());
        entity.setEmployeeName(adjustment.getEmployeeName());
        entity.setCycleId(adjustment.getCycleId());
        entity.setCycleNo(adjustment.getCycleNo());
        entity.setAdjustYear(adjustment.getAdjustYear());
        entity.setGrade(adjustment.getGrade());
        entity.setCurrentBaseSalary(adjustment.getCurrentBaseSalary());
        entity.setAdjustRatio(adjustment.getAdjustRatio());
        entity.setAdjustAmount(adjustment.getAdjustAmount());
        entity.setNewBaseSalary(adjustment.getNewBaseSalary());
        entity.setStatus(adjustment.getStatus());
        entity.setEffectiveDate(adjustment.getEffectiveDate());
        entity.setRemark(adjustment.getRemark());
    }
}
