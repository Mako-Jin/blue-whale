package com.bluewhale.erp.finance.domain.repository;

import com.bluewhale.erp.finance.domain.model.Budget;
import com.bluewhale.erp.finance.domain.model.BudgetQuery;

import java.util.List;
import java.util.Optional;

/**
 * 预算仓储。
 *
 * @author BlueWhale
 */
public interface BudgetRepository {

    /**
     * 分页查询预算。
     *
     * @param query 查询条件
     * @return 预算记录
     */
    List<Budget> page(BudgetQuery query);

    /**
     * 统计预算记录数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(BudgetQuery query);

    /**
     * 按期间 + 科目 + 部门查询预算。
     *
     * @param periodCode  期间
     * @param accountCode 科目编码
     * @param department  部门
     * @return 预算记录
     */
    Optional<Budget> find(String periodCode, String accountCode, String department);

    /**
     * 新增预算记录。
     *
     * @param budget 预算记录
     */
    void insert(Budget budget);

    /**
     * 更新预算记录。
     *
     * @param budget 预算记录
     */
    void update(Budget budget);

    /**
     * 查询期间内全部预算记录（科目编码、部门升序）。
     *
     * @param periodCode 期间
     * @return 预算记录
     */
    List<Budget> listByPeriod(String periodCode);
}
