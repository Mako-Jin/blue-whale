package com.bluewhale.erp.finance.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.finance.domain.model.FundPlan;
import com.bluewhale.erp.finance.domain.model.FundPlanQuery;
import com.bluewhale.erp.finance.domain.repository.FundPlanRepository;
import com.bluewhale.erp.finance.infrastructure.persistence.entity.FundPlanEntity;
import com.bluewhale.erp.finance.infrastructure.persistence.mapper.FundPlanMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 资金计划仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class FundPlanRepositoryImpl implements FundPlanRepository {

    private final FundPlanMapper fundPlanMapper;

    @Override
    public List<FundPlan> page(FundPlanQuery query) {
        Page<FundPlanEntity> page = fundPlanMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)),
                filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(FundPlanQuery query) {
        return fundPlanMapper.selectCount(filter(query));
    }

    @Override
    public Optional<FundPlan> find(String periodCode, Long accountId, String direction, String category) {
        return Optional.ofNullable(fundPlanMapper.selectOne(new LambdaQueryWrapper<FundPlanEntity>()
                .eq(FundPlanEntity::getPeriodCode, periodCode)
                .eq(FundPlanEntity::getAccountId, accountId)
                .eq(FundPlanEntity::getDirection, direction)
                .eq(FundPlanEntity::getCategory, category)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(FundPlan plan) {
        FundPlanEntity entity = new FundPlanEntity();
        fill(entity, plan);
        fundPlanMapper.insert(entity);
        plan.setId(entity.getId());
    }

    @Override
    public void update(FundPlan plan) {
        FundPlanEntity entity = new FundPlanEntity();
        entity.setId(plan.getId());
        fill(entity, plan);
        fundPlanMapper.updateById(entity);
    }

    @Override
    public List<FundPlan> listByPeriod(String periodCode) {
        return fundPlanMapper.selectList(new LambdaQueryWrapper<FundPlanEntity>()
                        .eq(FundPlanEntity::getPeriodCode, periodCode)
                        .orderByAsc(FundPlanEntity::getAccountNo)
                        .orderByAsc(FundPlanEntity::getDirection)
                        .orderByAsc(FundPlanEntity::getCategory))
                .stream().map(this::toDomain).toList();
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<FundPlanEntity> filter(FundPlanQuery query) {
        LambdaQueryWrapper<FundPlanEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getPeriodCode())) {
            wrapper.eq(FundPlanEntity::getPeriodCode, query.getPeriodCode());
        }
        if (query.getAccountId() != null) {
            wrapper.eq(FundPlanEntity::getAccountId, query.getAccountId());
        }
        if (StringUtils.hasText(query.getDirection())) {
            wrapper.eq(FundPlanEntity::getDirection, query.getDirection());
        }
        if (StringUtils.hasText(query.getCategory())) {
            wrapper.eq(FundPlanEntity::getCategory, query.getCategory());
        }
        return wrapper.orderByDesc(FundPlanEntity::getPeriodCode)
                .orderByAsc(FundPlanEntity::getAccountNo)
                .orderByAsc(FundPlanEntity::getDirection)
                .orderByAsc(FundPlanEntity::getCategory);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private FundPlan toDomain(FundPlanEntity entity) {
        FundPlan plan = new FundPlan();
        plan.setId(entity.getId());
        plan.setPeriodCode(entity.getPeriodCode());
        plan.setAccountId(entity.getAccountId());
        plan.setAccountNo(entity.getAccountNo());
        plan.setAccountName(entity.getAccountName());
        plan.setDirection(entity.getDirection());
        plan.setCategory(entity.getCategory());
        plan.setPlanAmount(entity.getPlanAmount());
        plan.setRemark(entity.getRemark());
        return plan;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param plan   领域模型
     */
    private void fill(FundPlanEntity entity, FundPlan plan) {
        entity.setPeriodCode(plan.getPeriodCode());
        entity.setAccountId(plan.getAccountId());
        entity.setAccountNo(plan.getAccountNo());
        entity.setAccountName(plan.getAccountName());
        entity.setDirection(plan.getDirection());
        entity.setCategory(plan.getCategory());
        entity.setPlanAmount(plan.getPlanAmount());
        entity.setRemark(plan.getRemark());
    }
}
