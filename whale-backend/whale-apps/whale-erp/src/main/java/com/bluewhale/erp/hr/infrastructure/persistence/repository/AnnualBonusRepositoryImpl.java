package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.AnnualBonus;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.repository.AnnualBonusRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.AnnualBonusEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.AnnualBonusMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 年终奖仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class AnnualBonusRepositoryImpl implements AnnualBonusRepository {

    /** 单号前缀 */
    private static final String DOC_PREFIX = "AB-";

    private final AnnualBonusMapper annualBonusMapper;

    @Override
    public List<AnnualBonus> page(HrQuery query) {
        Page<AnnualBonusEntity> page = annualBonusMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return annualBonusMapper.selectCount(filter(query));
    }

    @Override
    public Optional<AnnualBonus> findById(Long id) {
        return Optional.ofNullable(annualBonusMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<AnnualBonus> findByEmployeeAndYear(String employeeNo, int bonusYear) {
        return Optional.ofNullable(annualBonusMapper.selectOne(new LambdaQueryWrapper<AnnualBonusEntity>()
                .eq(AnnualBonusEntity::getEmployeeNo, employeeNo)
                .eq(AnnualBonusEntity::getBonusYear, bonusYear)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public String nextBonusNo(int bonusYear) {
        long sequence = annualBonusMapper.selectCount(new LambdaQueryWrapper<AnnualBonusEntity>()
                .eq(AnnualBonusEntity::getBonusYear, bonusYear)) + 1;
        return String.format("%s%d-%04d", DOC_PREFIX, bonusYear, sequence);
    }

    @Override
    public void insert(AnnualBonus bonus) {
        AnnualBonusEntity entity = new AnnualBonusEntity();
        fill(entity, bonus);
        annualBonusMapper.insert(entity);
        bonus.setId(entity.getId());
    }

    @Override
    public void update(AnnualBonus bonus) {
        AnnualBonusEntity entity = new AnnualBonusEntity();
        entity.setId(bonus.getId());
        entity.setStatus(bonus.getStatus());
        annualBonusMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<AnnualBonusEntity> filter(HrQuery query) {
        LambdaQueryWrapper<AnnualBonusEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(AnnualBonusEntity::getEmployeeNo, query.getKeyword())
                    .or().like(AnnualBonusEntity::getEmployeeName, query.getKeyword())
                    .or().like(AnnualBonusEntity::getBonusNo, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(AnnualBonusEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByDesc(AnnualBonusEntity::getBonusYear)
                .orderByDesc(AnnualBonusEntity::getBonusNo);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private AnnualBonus toDomain(AnnualBonusEntity entity) {
        AnnualBonus bonus = new AnnualBonus();
        bonus.setId(entity.getId());
        bonus.setBonusNo(entity.getBonusNo());
        bonus.setEmployeeNo(entity.getEmployeeNo());
        bonus.setEmployeeName(entity.getEmployeeName());
        bonus.setBonusYear(entity.getBonusYear() == null ? 0 : entity.getBonusYear());
        bonus.setAmount(entity.getAmount());
        bonus.setTax(entity.getTax());
        bonus.setNetAmount(entity.getNetAmount());
        bonus.setStatus(entity.getStatus());
        bonus.setRemark(entity.getRemark());
        return bonus;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param bonus  领域模型
     */
    private void fill(AnnualBonusEntity entity, AnnualBonus bonus) {
        entity.setBonusNo(bonus.getBonusNo());
        entity.setEmployeeNo(bonus.getEmployeeNo());
        entity.setEmployeeName(bonus.getEmployeeName());
        entity.setBonusYear(bonus.getBonusYear());
        entity.setAmount(bonus.getAmount());
        entity.setTax(bonus.getTax());
        entity.setNetAmount(bonus.getNetAmount());
        entity.setStatus(bonus.getStatus());
        entity.setRemark(bonus.getRemark());
    }
}
