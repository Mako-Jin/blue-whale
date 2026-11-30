package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.SpecialDeduction;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 专项附加扣除视图。
 *
 * @author BlueWhale
 */
@Data
public class SpecialDeductionView {

    /** 主键 */
    private Long id;

    /** 员工编号 */
    private String employeeNo;

    /** 扣除类型 */
    private String deductionType;

    /** 每月扣除金额 */
    private BigDecimal monthlyAmount;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param deduction 扣除配置
     * @return 视图
     */
    public static SpecialDeductionView of(SpecialDeduction deduction) {
        SpecialDeductionView view = new SpecialDeductionView();
        view.setId(deduction.getId());
        view.setEmployeeNo(deduction.getEmployeeNo());
        view.setDeductionType(deduction.getDeductionType());
        view.setMonthlyAmount(deduction.getMonthlyAmount());
        view.setStatus(deduction.getStatus());
        view.setRemark(deduction.getRemark());
        return view;
    }
}
