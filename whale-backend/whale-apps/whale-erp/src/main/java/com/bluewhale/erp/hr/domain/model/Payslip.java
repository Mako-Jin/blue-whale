package com.bluewhale.erp.hr.domain.model;

import lombok.Data;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/**
 * 工资条。
 *
 * <p>计薪规则：应发 = 基本工资 + 津贴 + 加班费 + 自定义收入项 − 请假扣款 − 缺勤扣款 − 自定义扣减项；
 * 社保/公积金按计薪基数比例扣减；个税按累计预扣法（累计应纳税所得额 × 年度预扣率 − 速算扣除数 − 累计已预扣税额，
 * 不低于 0）计算；实发 = 应发 − 社保 − 公积金 − 本月个税。</p>
 *
 * @author BlueWhale
 */
@Data
public class Payslip {

    /** 金额精度 */
    private static final int MONEY_SCALE = 2;

    /** 比例精度 */
    private static final int RATE_SCALE = 4;

    /** 主键 */
    private Long id;

    /** 薪资批次主键 */
    private Long payrollId;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 组织编码快照 */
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

    /** 薪资项明细 */
    private List<PayslipItem> items;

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

    /**
     * 按员工档案、考勤与参数计算工资条（首月或无可参考历史）。
     *
     * @param employee 员工
     * @param attendance 考勤（可为空，按无请假/加班/缺勤处理）
     * @param rates 薪资参数
     * @return 工资条
     */
    public static Payslip build(Employee employee, AttendanceSummary attendance, HrPayrollRates rates) {
        return build(employee, attendance, rates, WithholdingContext.firstMonth());
    }

    /**
     * 按员工档案、考勤、参数与累计预扣上下文计算工资条。
     *
     * @param employee 员工
     * @param attendance 考勤（可为空，按无请假/加班/缺勤处理）
     * @param rates 薪资参数
     * @param withholding 累计预扣上下文（为空按首月处理）
     * @return 工资条
     */
    public static Payslip build(Employee employee, AttendanceSummary attendance, HrPayrollRates rates,
                                WithholdingContext withholding) {
        return build(employee, attendance, rates, withholding, List.of());
    }

    /**
     * 按员工档案、考勤、参数、累计预扣上下文与启用薪资项计算工资条。
     *
     * @param employee 员工
     * @param attendance 考勤（可为空，按无请假/加班/缺勤处理）
     * @param rates 薪资参数
     * @param withholding 累计预扣上下文（为空按首月处理）
     * @param payrollItems 启用薪资项（可为空）
     * @return 工资条
     */
    public static Payslip build(Employee employee, AttendanceSummary attendance, HrPayrollRates rates,
                                WithholdingContext withholding, List<PayrollItem> payrollItems) {
        Payslip payslip = new Payslip();
        payslip.employeeNo = employee.getEmployeeNo();
        payslip.employeeName = employee.getName();
        payslip.orgCode = employee.getOrgCode();
        BigDecimal base = money(employee.getBaseSalary());
        BigDecimal allowance = money(employee.getAllowance());
        payslip.baseSalary = base;
        payslip.allowance = allowance;

        BigDecimal monthlyDays = rates.getMonthlyWorkDays();
        BigDecimal hourlyRate = base.divide(monthlyDays.multiply(rates.getDailyHours()), RATE_SCALE, RoundingMode.HALF_UP);
        BigDecimal leaveHours = decimal(attendance == null ? null : attendance.getLeaveHours());
        BigDecimal overtimeHours = decimal(attendance == null ? null : attendance.getOvertimeHours());
        BigDecimal absentDays = decimal(attendance == null ? null : attendance.getAbsentDays());

        payslip.overtimePay = money(hourlyRate.multiply(overtimeHours).multiply(rates.getOvertimeMultiplier()));
        payslip.leaveDeduction = money(hourlyRate.multiply(leaveHours));
        payslip.absenceDeduction = money(base.divide(monthlyDays, RATE_SCALE, RoundingMode.HALF_UP).multiply(absentDays));

        List<PayslipItem> itemLines = new ArrayList<>();
        BigDecimal otherEarning = BigDecimal.ZERO;
        BigDecimal otherDeduction = BigDecimal.ZERO;
        if (payrollItems != null) {
            for (PayrollItem payrollItem : payrollItems) {
                if (!payrollItem.enabled()) {
                    continue;
                }
                PayslipItem line = PayslipItem.of(payrollItem);
                itemLines.add(line);
                if (line.earning()) {
                    otherEarning = otherEarning.add(line.getAmount());
                } else {
                    otherDeduction = otherDeduction.add(line.getAmount());
                }
            }
        }
        payslip.items = itemLines;
        payslip.otherEarning = money(otherEarning);
        payslip.otherDeduction = money(otherDeduction);

        BigDecimal gross = base.add(allowance).add(payslip.overtimePay).add(payslip.otherEarning)
                .subtract(payslip.leaveDeduction).subtract(payslip.absenceDeduction)
                .subtract(payslip.otherDeduction);
        if (gross.signum() < 0) {
            gross = BigDecimal.ZERO;
        }
        payslip.grossPay = money(gross);

        BigDecimal contributionBase = money(employee.contributionBase());
        payslip.socialInsurance = money(contributionBase.multiply(rates.getSocialInsuranceRate()));
        payslip.housingFund = money(contributionBase.multiply(rates.getHousingFundRate()));

        WithholdingContext context = withholding == null ? WithholdingContext.firstMonth() : withholding;
        BigDecimal threshold = rates.getTaxThreshold();
        payslip.specialDeduction = money(context.getSpecialDeduction());
        payslip.cumulativeIncome = money(context.cumulativeIncome(payslip.grossPay));
        payslip.cumulativeTaxable = money(context.cumulativeTaxable(payslip.grossPay,
                payslip.socialInsurance, payslip.housingFund, threshold));
        payslip.cumulativeTax = money(context.cumulativeTax(payslip.grossPay,
                payslip.socialInsurance, payslip.housingFund, threshold));
        payslip.tax = money(context.monthTax(payslip.grossPay,
                payslip.socialInsurance, payslip.housingFund, threshold));

        payslip.netPay = money(payslip.grossPay.subtract(payslip.socialInsurance)
                .subtract(payslip.housingFund).subtract(payslip.tax));
        return payslip;
    }

    /**
     * 按本币实发折算发放币种金额（本币计薪与计税，发放按批次币种与汇率折算）。
     *
     * @param currency     发放币种
     * @param exchangeRate 本币兑发放币种汇率
     */
    public void settle(String currency, BigDecimal exchangeRate) {
        this.currency = currency;
        this.exchangeRate = (exchangeRate == null ? BigDecimal.ONE : exchangeRate)
                .setScale(RATE_SCALE, RoundingMode.HALF_UP);
        this.payableAmount = money(netPay.multiply(this.exchangeRate));
    }

    /**
     * 金额保留 2 位小数。
     *
     * @param value 金额
     * @return 规范化金额
     */
    private static BigDecimal money(BigDecimal value) {
        return decimal(value).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 空值转零。
     *
     * @param value 数值
     * @return 非空数值
     */
    private static BigDecimal decimal(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
