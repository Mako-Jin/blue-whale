package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.AnnualBonus;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 年终奖视图。
 *
 * @author BlueWhale
 */
@Data
public class AnnualBonusView {

    /** 主键 */
    private Long id;

    /** 年终奖单号 */
    private String bonusNo;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名 */
    private String employeeName;

    /** 奖金所属年度 */
    private int bonusYear;

    /** 奖金金额 */
    private BigDecimal amount;

    /** 单独计税个税 */
    private BigDecimal tax;

    /** 实发金额 */
    private BigDecimal netAmount;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param bonus 年终奖
     * @return 视图
     */
    public static AnnualBonusView of(AnnualBonus bonus) {
        AnnualBonusView view = new AnnualBonusView();
        view.setId(bonus.getId());
        view.setBonusNo(bonus.getBonusNo());
        view.setEmployeeNo(bonus.getEmployeeNo());
        view.setEmployeeName(bonus.getEmployeeName());
        view.setBonusYear(bonus.getBonusYear());
        view.setAmount(bonus.getAmount());
        view.setTax(bonus.getTax());
        view.setNetAmount(bonus.getNetAmount());
        view.setStatus(bonus.getStatus());
        view.setRemark(bonus.getRemark());
        return view;
    }
}
