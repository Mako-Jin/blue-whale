package com.bluewhale.erp.hr.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.hr.domain.model.AnnualSettlement;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.repository.AnnualSettlementRepository;
import com.bluewhale.erp.hr.infrastructure.persistence.entity.AnnualSettlementEntity;
import com.bluewhale.erp.hr.infrastructure.persistence.mapper.AnnualSettlementMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 薪资年度汇算仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class AnnualSettlementRepositoryImpl implements AnnualSettlementRepository {

    private final AnnualSettlementMapper annualSettlementMapper;

    @Override
    public List<AnnualSettlement> page(HrQuery query) {
        Page<AnnualSettlementEntity> page = annualSettlementMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)), filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(HrQuery query) {
        return annualSettlementMapper.selectCount(filter(query));
    }

    @Override
    public Optional<AnnualSettlement> findById(Long id) {
        return Optional.ofNullable(annualSettlementMapper.selectById(id)).map(this::toDomain);
    }

    @Override
    public Optional<AnnualSettlement> findByEmployeeAndYear(String employeeNo, int taxYear) {
        return Optional.ofNullable(annualSettlementMapper.selectOne(
                new LambdaQueryWrapper<AnnualSettlementEntity>()
                        .eq(AnnualSettlementEntity::getEmployeeNo, employeeNo)
                        .eq(AnnualSettlementEntity::getTaxYear, taxYear)
                        .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(AnnualSettlement settlement) {
        AnnualSettlementEntity entity = new AnnualSettlementEntity();
        fill(entity, settlement);
        annualSettlementMapper.insert(entity);
        settlement.setId(entity.getId());
    }

    @Override
    public void update(AnnualSettlement settlement) {
        AnnualSettlementEntity entity = new AnnualSettlementEntity();
        entity.setId(settlement.getId());
        entity.setStatus(settlement.getStatus());
        annualSettlementMapper.updateById(entity);
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<AnnualSettlementEntity> filter(HrQuery query) {
        LambdaQueryWrapper<AnnualSettlementEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getKeyword())) {
            wrapper.and(w -> w.like(AnnualSettlementEntity::getEmployeeNo, query.getKeyword())
                    .or().like(AnnualSettlementEntity::getEmployeeName, query.getKeyword()));
        }
        if (StringUtils.hasText(query.getStatus())) {
            wrapper.eq(AnnualSettlementEntity::getStatus, query.getStatus());
        }
        return wrapper.orderByDesc(AnnualSettlementEntity::getTaxYear)
                .orderByDesc(AnnualSettlementEntity::getId);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private AnnualSettlement toDomain(AnnualSettlementEntity entity) {
        AnnualSettlement settlement = new AnnualSettlement();
        settlement.setId(entity.getId());
        settlement.setEmployeeNo(entity.getEmployeeNo());
        settlement.setEmployeeName(entity.getEmployeeName());
        settlement.setTaxYear(entity.getTaxYear() == null ? 0 : entity.getTaxYear());
        settlement.setTotalIncome(entity.getTotalIncome());
        settlement.setTotalSocialInsurance(entity.getTotalSocialInsurance());
        settlement.setTotalHousingFund(entity.getTotalHousingFund());
        settlement.setTotalSpecialDeduction(entity.getTotalSpecialDeduction());
        settlement.setTotalTaxWithheld(entity.getTotalTaxWithheld());
        settlement.setAnnualThreshold(entity.getAnnualThreshold());
        settlement.setAnnualTaxable(entity.getAnnualTaxable());
        settlement.setAnnualTax(entity.getAnnualTax());
        settlement.setSettleAmount(entity.getSettleAmount());
        settlement.setStatus(entity.getStatus());
        settlement.setRemark(entity.getRemark());
        return settlement;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity     实体
     * @param settlement 领域模型
     */
    private void fill(AnnualSettlementEntity entity, AnnualSettlement settlement) {
        entity.setEmployeeNo(settlement.getEmployeeNo());
        entity.setEmployeeName(settlement.getEmployeeName());
        entity.setTaxYear(settlement.getTaxYear());
        entity.setTotalIncome(settlement.getTotalIncome());
        entity.setTotalSocialInsurance(settlement.getTotalSocialInsurance());
        entity.setTotalHousingFund(settlement.getTotalHousingFund());
        entity.setTotalSpecialDeduction(settlement.getTotalSpecialDeduction());
        entity.setTotalTaxWithheld(settlement.getTotalTaxWithheld());
        entity.setAnnualThreshold(settlement.getAnnualThreshold());
        entity.setAnnualTaxable(settlement.getAnnualTaxable());
        entity.setAnnualTax(settlement.getAnnualTax());
        entity.setSettleAmount(settlement.getSettleAmount());
        entity.setStatus(settlement.getStatus());
        entity.setRemark(settlement.getRemark());
    }
}
