package com.bluewhale.erp.finance.infrastructure.persistence.repository;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.bluewhale.erp.finance.domain.model.Budget;
import com.bluewhale.erp.finance.domain.model.BudgetQuery;
import com.bluewhale.erp.finance.domain.repository.BudgetRepository;
import com.bluewhale.erp.finance.infrastructure.persistence.entity.BudgetEntity;
import com.bluewhale.erp.finance.infrastructure.persistence.mapper.BudgetMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;

/**
 * 预算仓储实现（MyBatis-Plus）。
 *
 * @author BlueWhale
 */
@Repository
@RequiredArgsConstructor
public class BudgetRepositoryImpl implements BudgetRepository {

    private final BudgetMapper budgetMapper;

    @Override
    public List<Budget> page(BudgetQuery query) {
        Page<BudgetEntity> page = budgetMapper.selectPage(
                new Page<>(Math.max(query.getCurrent(), 1L), Math.max(query.getSize(), 1L)),
                filter(query));
        return page.getRecords().stream().map(this::toDomain).toList();
    }

    @Override
    public long count(BudgetQuery query) {
        return budgetMapper.selectCount(filter(query));
    }

    @Override
    public Optional<Budget> find(String periodCode, String accountCode, String department) {
        return Optional.ofNullable(budgetMapper.selectOne(new LambdaQueryWrapper<BudgetEntity>()
                .eq(BudgetEntity::getPeriodCode, periodCode)
                .eq(BudgetEntity::getAccountCode, accountCode)
                .eq(BudgetEntity::getDepartment, department)
                .last("limit 1"))).map(this::toDomain);
    }

    @Override
    public void insert(Budget budget) {
        BudgetEntity entity = new BudgetEntity();
        fill(entity, budget);
        budgetMapper.insert(entity);
        budget.setId(entity.getId());
    }

    @Override
    public void update(Budget budget) {
        BudgetEntity entity = new BudgetEntity();
        entity.setId(budget.getId());
        fill(entity, budget);
        budgetMapper.updateById(entity);
    }

    @Override
    public List<Budget> listByPeriod(String periodCode) {
        return budgetMapper.selectList(new LambdaQueryWrapper<BudgetEntity>()
                        .eq(BudgetEntity::getPeriodCode, periodCode)
                        .orderByAsc(BudgetEntity::getAccountCode)
                        .orderByAsc(BudgetEntity::getDepartment))
                .stream().map(this::toDomain).toList();
    }

    /**
     * 构建查询条件。
     *
     * @param query 查询条件
     * @return Lambda 条件
     */
    private LambdaQueryWrapper<BudgetEntity> filter(BudgetQuery query) {
        LambdaQueryWrapper<BudgetEntity> wrapper = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(query.getPeriodCode())) {
            wrapper.eq(BudgetEntity::getPeriodCode, query.getPeriodCode());
        }
        if (StringUtils.hasText(query.getAccountCode())) {
            wrapper.like(BudgetEntity::getAccountCode, query.getAccountCode());
        }
        if (StringUtils.hasText(query.getDepartment())) {
            wrapper.like(BudgetEntity::getDepartment, query.getDepartment());
        }
        return wrapper.orderByDesc(BudgetEntity::getPeriodCode)
                .orderByAsc(BudgetEntity::getAccountCode)
                .orderByAsc(BudgetEntity::getDepartment);
    }

    /**
     * 实体转领域模型。
     *
     * @param entity 实体
     * @return 领域模型
     */
    private Budget toDomain(BudgetEntity entity) {
        Budget budget = new Budget();
        budget.setId(entity.getId());
        budget.setPeriodCode(entity.getPeriodCode());
        budget.setAccountCode(entity.getAccountCode());
        budget.setAccountName(entity.getAccountName());
        budget.setDepartment(entity.getDepartment());
        budget.setBudgetAmount(entity.getBudgetAmount());
        budget.setRemark(entity.getRemark());
        return budget;
    }

    /**
     * 领域模型写入实体。
     *
     * @param entity 实体
     * @param budget 领域模型
     */
    private void fill(BudgetEntity entity, Budget budget) {
        entity.setPeriodCode(budget.getPeriodCode());
        entity.setAccountCode(budget.getAccountCode());
        entity.setAccountName(budget.getAccountName());
        entity.setDepartment(budget.getDepartment());
        entity.setBudgetAmount(budget.getBudgetAmount());
        entity.setRemark(budget.getRemark());
    }
}
