package com.bluewhale.erp.analytics.domain.model;

import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * 预算事实只读投影（来源视图 {@code v_erp_bi_budget_fact}）。
 *
 * <p>预算按「期间 + 科目」汇总，实际额为已记账凭证分录借方净额；不含部门维度，
 * 用于超预算预警的执行率判断。</p>
 *
 * @author BlueWhale
 */
@Data
public class BudgetFact {

    /** 期间 yyyyMM */
    private String periodCode;

    /** 科目编码 */
    private String accountCode;

    /** 科目名称 */
    private String accountName;

    /** 预算金额（同科目跨部门合计） */
    private BigDecimal budgetAmount;

    /** 实际发生额（借方净额） */
    private BigDecimal actualAmount;

    /**
     * 执行率（实际 ÷ 预算 × 100，保留 4 位）。
     *
     * @return 执行率百分比；预算不大于 0 时返回 {@code null}
     */
    public BigDecimal usageRate() {
        if (budgetAmount == null || budgetAmount.signum() <= 0) {
            return null;
        }
        BigDecimal actual = actualAmount == null ? BigDecimal.ZERO : actualAmount;
        return actual.multiply(BigDecimal.valueOf(100))
                .divide(budgetAmount, 4, RoundingMode.HALF_UP);
    }
}
