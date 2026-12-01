package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.AnnualSettlement;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 薪资年度汇算视图。
 *
 * @author BlueWhale
 */
@Data
public class AnnualSettlementView {

    /** 主键 */
    private Long id;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名 */
    private String employeeName;

    /** 纳税年度 */
    private int taxYear;

    /** 年度综合所得 */
    private BigDecimal totalIncome;

    /** 年度社保个人部分 */
    private BigDecimal totalSocialInsurance;

    /** 年度公积金个人部分 */
    private BigDecimal totalHousingFund;

    /** 年度专项附加扣除 */
    private BigDecimal totalSpecialDeduction;

    /** 年度已预扣税额 */
    private BigDecimal totalTaxWithheld;

    /** 年度基本减除费用 */
    private BigDecimal annualThreshold;

    /** 年度应纳税所得额 */
    private BigDecimal annualTaxable;

    /** 年度应纳税额 */
    private BigDecimal annualTax;

    /** 应补（正）/应退（负）税额 */
    private BigDecimal settleAmount;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param settlement 年度汇算
     * @return 视图
     */
    public static AnnualSettlementView of(AnnualSettlement settlement) {
        AnnualSettlementView view = new AnnualSettlementView();
        view.setId(settlement.getId());
        view.setEmployeeNo(settlement.getEmployeeNo());
        view.setEmployeeName(settlement.getEmployeeName());
        view.setTaxYear(settlement.getTaxYear());
        view.setTotalIncome(settlement.getTotalIncome());
        view.setTotalSocialInsurance(settlement.getTotalSocialInsurance());
        view.setTotalHousingFund(settlement.getTotalHousingFund());
        view.setTotalSpecialDeduction(settlement.getTotalSpecialDeduction());
        view.setTotalTaxWithheld(settlement.getTotalTaxWithheld());
        view.setAnnualThreshold(settlement.getAnnualThreshold());
        view.setAnnualTaxable(settlement.getAnnualTaxable());
        view.setAnnualTax(settlement.getAnnualTax());
        view.setSettleAmount(settlement.getSettleAmount());
        view.setStatus(settlement.getStatus());
        view.setRemark(settlement.getRemark());
        return view;
    }
}
