package com.bluewhale.erp.finance.application.view;

import com.bluewhale.erp.finance.domain.model.Budget;
import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 预算执行对比视图。
 *
 * <p>实际发生额取已记账凭证该科目期间的借方净额（借 − 贷）；执行率 = 实际 ÷ 预算，
 * 预算为 0 时不计算执行率；差额 = 预算 − 实际，实际大于预算视为超支。</p>
 *
 * @author BlueWhale
 */
@Data
public class BudgetExecutionView {

    /** 期间 yyyyMM */
    private String periodCode;

    /** 科目编码 */
    private String accountCode;

    /** 科目名称 */
    private String accountName;

    /** 部门 */
    private String department;

    /** 预算金额 */
    private BigDecimal budgetAmount;

    /** 实际发生额 */
    private BigDecimal actualAmount;

    /** 执行率（预算为 0 时为空） */
    private BigDecimal executionRate;

    /** 差额（预算 − 实际） */
    private BigDecimal variance;

    /** 是否超预算 */
    private boolean overBudget;

    /**
     * 由预算记录与实际发生额构建视图。
     *
     * @param budget       预算记录
     * @param actualAmount 实际发生额，可为空
     * @return 执行对比视图
     */
    public static BudgetExecutionView of(Budget budget, BigDecimal actualAmount) {
        BigDecimal actual = actualAmount == null ? BigDecimal.ZERO : actualAmount;
        BudgetExecutionView view = new BudgetExecutionView();
        view.setPeriodCode(budget.getPeriodCode());
        view.setAccountCode(budget.getAccountCode());
        view.setAccountName(budget.getAccountName());
        view.setDepartment(budget.getDepartment());
        view.setBudgetAmount(budget.getBudgetAmount());
        view.setActualAmount(actual);
        BigDecimal budgetAmountValue = budget.getBudgetAmount();
        view.setExecutionRate(budgetAmountValue.signum() > 0
                ? actual.divide(budgetAmountValue, 4, RoundingMode.HALF_UP) : null);
        view.setVariance(budgetAmountValue.subtract(actual));
        view.setOverBudget(actual.compareTo(budgetAmountValue) > 0);
        return view;
    }
}
