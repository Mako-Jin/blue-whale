package com.bluewhale.erp.finance.domain.repository;

import com.bluewhale.erp.finance.domain.model.FundPlan;
import com.bluewhale.erp.finance.domain.model.FundPlanQuery;

import java.util.List;
import java.util.Optional;

/**
 * 资金计划仓储。
 *
 * @author BlueWhale
 */
public interface FundPlanRepository {

    /**
     * 分页查询资金计划。
     *
     * @param query 查询条件
     * @return 资金计划列表
     */
    List<FundPlan> page(FundPlanQuery query);

    /**
     * 统计资金计划数量。
     *
     * @param query 查询条件
     * @return 总条数
     */
    long count(FundPlanQuery query);

    /**
     * 按「期间 + 银行账户 + 方向 + 类别」查询。
     *
     * @param periodCode 期间
     * @param accountId  银行账户 ID
     * @param direction  方向
     * @param category   类别
     * @return 资金计划
     */
    Optional<FundPlan> find(String periodCode, Long accountId, String direction, String category);

    /**
     * 新增资金计划。
     *
     * @param plan 资金计划
     */
    void insert(FundPlan plan);

    /**
     * 更新资金计划。
     *
     * @param plan 资金计划
     */
    void update(FundPlan plan);

    /**
     * 查询期间内全部资金计划（现金流水预测用）。
     *
     * @param periodCode 期间
     * @return 资金计划
     */
    List<FundPlan> listByPeriod(String periodCode);
}
