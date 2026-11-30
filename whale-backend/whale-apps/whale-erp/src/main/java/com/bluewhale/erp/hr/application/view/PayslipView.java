package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.Payslip;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

/**
 * 工资条视图。
 *
 * @author BlueWhale
 */
@Data
public class PayslipView {

    /** 主键 */
    private Long id;

    /** 薪资批次主键 */
    private Long payrollId;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名 */
    private String employeeName;

    /** 组织编码 */
    private String orgCode;

    /** 发放币种 */
    private String currency;

    /** 本币兑发放币种汇率 */
    private BigDecimal exchangeRate;

    /** 基本工资 */
    private BigDecimal baseSalary;

    /** 固定津贴 */
    private BigDecimal allowance;

    /** 加班费 */
    private BigDecimal overtimePay;

    /** 请假扣款 */
    private BigDecimal leaveDeduction;

    /** 缺勤扣款 */
    private BigDecimal absenceDeduction;

    /** 其他收入（自定义收入项合计） */
    private BigDecimal otherEarning;

    /** 其他扣减（自定义扣减项合计） */
    private BigDecimal otherDeduction;

    /** 应发工资 */
    private BigDecimal grossPay;

    /** 社保个人部分 */
    private BigDecimal socialInsurance;

    /** 公积金个人部分 */
    private BigDecimal housingFund;

    /** 本月专项附加扣除 */
    private BigDecimal specialDeduction;

    /** 个人所得税（本月） */
    private BigDecimal tax;

    /** 实发工资 */
    private BigDecimal netPay;

    /** 实发折算发放币种金额 */
    private BigDecimal payableAmount;

    /** 本年累计收入 */
    private BigDecimal cumulativeIncome;

    /** 本年累计应纳税所得额 */
    private BigDecimal cumulativeTaxable;

    /** 本年累计应纳税额 */
    private BigDecimal cumulativeTax;

    /** 薪资项明细 */
    private List<PayslipItemView> items;

    /**
     * 由领域对象构建视图。
     *
     * @param payslip 工资条
     * @return 视图
     */
    public static PayslipView of(Payslip payslip) {
        PayslipView view = new PayslipView();
        view.setId(payslip.getId());
        view.setPayrollId(payslip.getPayrollId());
        view.setEmployeeNo(payslip.getEmployeeNo());
        view.setEmployeeName(payslip.getEmployeeName());
        view.setOrgCode(payslip.getOrgCode());
        view.setCurrency(payslip.getCurrency());
        view.setExchangeRate(payslip.getExchangeRate());
        view.setBaseSalary(payslip.getBaseSalary());
        view.setAllowance(payslip.getAllowance());
        view.setOvertimePay(payslip.getOvertimePay());
        view.setLeaveDeduction(payslip.getLeaveDeduction());
        view.setAbsenceDeduction(payslip.getAbsenceDeduction());
        view.setOtherEarning(payslip.getOtherEarning());
        view.setOtherDeduction(payslip.getOtherDeduction());
        view.setGrossPay(payslip.getGrossPay());
        view.setSocialInsurance(payslip.getSocialInsurance());
        view.setHousingFund(payslip.getHousingFund());
        view.setSpecialDeduction(payslip.getSpecialDeduction());
        view.setTax(payslip.getTax());
        view.setNetPay(payslip.getNetPay());
        view.setPayableAmount(payslip.getPayableAmount());
        view.setCumulativeIncome(payslip.getCumulativeIncome());
        view.setCumulativeTaxable(payslip.getCumulativeTaxable());
        view.setCumulativeTax(payslip.getCumulativeTax());
        if (payslip.getItems() != null) {
            view.setItems(payslip.getItems().stream().map(PayslipItemView::of).toList());
        }
        return view;
    }
}
