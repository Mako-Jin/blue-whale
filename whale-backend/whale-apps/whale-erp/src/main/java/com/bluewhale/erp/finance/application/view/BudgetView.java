package com.bluewhale.erp.finance.application.view;

import com.bluewhale.erp.finance.domain.model.Budget;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 预算编制视图。
 *
 * @author BlueWhale
 */
@Data
public class BudgetView {

    /** 主键 */
    private Long id;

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

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param budget 预算记录
     * @return 视图
     */
    public static BudgetView of(Budget budget) {
        BudgetView view = new BudgetView();
        view.setId(budget.getId());
        view.setPeriodCode(budget.getPeriodCode());
        view.setAccountCode(budget.getAccountCode());
        view.setAccountName(budget.getAccountName());
        view.setDepartment(budget.getDepartment());
        view.setBudgetAmount(budget.getBudgetAmount());
        view.setRemark(budget.getRemark());
        return view;
    }
}
