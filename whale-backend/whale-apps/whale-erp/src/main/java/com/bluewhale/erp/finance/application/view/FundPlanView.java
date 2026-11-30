package com.bluewhale.erp.finance.application.view;

import com.bluewhale.erp.finance.domain.model.FundPlan;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 资金计划视图。
 *
 * @author BlueWhale
 */
@Data
public class FundPlanView {

    /** 主键 */
    private Long id;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 银行账户 ID */
    private Long accountId;

    /** 银行账户编码 */
    private String accountNo;

    /** 银行账户名称 */
    private String accountName;

    /** 方向 IN / OUT */
    private String direction;

    /** 类别 */
    private String category;

    /** 计划金额 */
    private BigDecimal planAmount;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param plan 资金计划
     * @return 视图
     */
    public static FundPlanView of(FundPlan plan) {
        FundPlanView view = new FundPlanView();
        view.setId(plan.getId());
        view.setPeriodCode(plan.getPeriodCode());
        view.setAccountId(plan.getAccountId());
        view.setAccountNo(plan.getAccountNo());
        view.setAccountName(plan.getAccountName());
        view.setDirection(plan.getDirection());
        view.setCategory(plan.getCategory());
        view.setPlanAmount(plan.getPlanAmount());
        view.setRemark(plan.getRemark());
        return view;
    }
}
