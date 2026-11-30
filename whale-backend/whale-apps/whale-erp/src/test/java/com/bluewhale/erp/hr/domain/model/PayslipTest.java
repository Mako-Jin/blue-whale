package com.bluewhale.erp.hr.domain.model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * {@link Payslip} 计薪与累计预扣规则单元测试。
 *
 * @author BlueWhale
 */
class PayslipTest {

    @Test
    @DisplayName("无考勤时按基本工资与津贴计薪并代扣社保公积金个税")
    void shouldBuildWithoutAttendance() {
        Payslip payslip = Payslip.build(employee("10000", "1000", "10000"), null, new HrPayrollRates());

        assertEquals(0, payslip.getOvertimePay().compareTo(BigDecimal.ZERO));
        assertEquals(0, payslip.getLeaveDeduction().compareTo(BigDecimal.ZERO));
        assertEquals(0, payslip.getGrossPay().compareTo(new BigDecimal("11000.00")));
        assertEquals(0, payslip.getSocialInsurance().compareTo(new BigDecimal("1050.00")));
        assertEquals(0, payslip.getHousingFund().compareTo(new BigDecimal("700.00")));
        assertEquals(0, payslip.getSpecialDeduction().compareTo(BigDecimal.ZERO));
        assertEquals(0, payslip.getCumulativeIncome().compareTo(new BigDecimal("11000.00")));
        assertEquals(0, payslip.getCumulativeTaxable().compareTo(new BigDecimal("4250.00")));
        assertEquals(0, payslip.getCumulativeTax().compareTo(new BigDecimal("127.50")));
        assertEquals(0, payslip.getTax().compareTo(new BigDecimal("127.50")));
        assertEquals(0, payslip.getNetPay().compareTo(new BigDecimal("9122.50")));
    }

    @Test
    @DisplayName("有考勤时计算加班费、请假与缺勤扣款")
    void shouldBuildWithAttendance() {
        Payslip payslip = Payslip.build(employee("10000", "1000", "10000"), attendance(), new HrPayrollRates());

        assertEquals(0, payslip.getOvertimePay().compareTo(new BigDecimal("689.66")));
        assertEquals(0, payslip.getLeaveDeduction().compareTo(new BigDecimal("459.77")));
        assertEquals(0, payslip.getAbsenceDeduction().compareTo(new BigDecimal("459.77")));
        assertEquals(0, payslip.getGrossPay().compareTo(new BigDecimal("10770.12")));
        assertEquals(0, payslip.getTax().compareTo(new BigDecimal("120.60")));
        assertEquals(0, payslip.getNetPay().compareTo(new BigDecimal("8899.52")));
    }

    @Test
    @DisplayName("社保基数为零时按基本工资计提")
    void shouldFallbackToBaseSalary() {
        Payslip payslip = Payslip.build(employee("10000", "0", "0"), null, new HrPayrollRates());

        assertEquals(0, payslip.getSocialInsurance().compareTo(new BigDecimal("1050.00")));
    }

    @Test
    @DisplayName("累计预扣按同年度历史累计与本年度预扣率表计算")
    void shouldCalculateCumulativeTax() {
        WithholdingContext context = WithholdingContext.of(new BigDecimal("11000"), new BigDecimal("1750"),
                new BigDecimal("127.50"), 2, new BigDecimal("1000"));

        Payslip payslip = Payslip.build(employee("10000", "1000", "10000"), null, new HrPayrollRates(), context);

        assertEquals(0, payslip.getSpecialDeduction().compareTo(new BigDecimal("1000.00")));
        assertEquals(0, payslip.getCumulativeIncome().compareTo(new BigDecimal("22000.00")));
        assertEquals(0, payslip.getCumulativeTaxable().compareTo(new BigDecimal("7500.00")));
        assertEquals(0, payslip.getCumulativeTax().compareTo(new BigDecimal("225.00")));
        assertEquals(0, payslip.getTax().compareTo(new BigDecimal("97.50")));
        assertEquals(0, payslip.getNetPay().compareTo(new BigDecimal("9152.50")));
    }

    @Test
    @DisplayName("累计税额低于已预扣税额时本月个税归零")
    void shouldFloorMonthlyTaxAtZero() {
        WithholdingContext context = WithholdingContext.of(new BigDecimal("100000"), new BigDecimal("10000"),
                new BigDecimal("10000"), 12, BigDecimal.ZERO);

        Payslip payslip = Payslip.build(employee("10000", "0", "10000"), null, new HrPayrollRates(), context);

        assertEquals(0, payslip.getTax().compareTo(BigDecimal.ZERO));
        assertEquals(0, payslip.getNetPay().compareTo(payslip.getGrossPay()
                .subtract(payslip.getSocialInsurance()).subtract(payslip.getHousingFund())));
    }

    @Test
    @DisplayName("自定义薪资项计入应发与扣减并生成明细快照")
    void shouldApplyPayrollItems() {
        List<PayrollItem> items = List.of(
                PayrollItem.create("MEAL_ALLOWANCE", "餐补", HrStatus.ITEM_EARNING,
                        new BigDecimal("500"), null),
                PayrollItem.create("UNION_FEE", "工会费", HrStatus.ITEM_DEDUCTION,
                        new BigDecimal("200"), null));

        Payslip payslip = Payslip.build(employee("10000", "1000", "10000"), null,
                new HrPayrollRates(), WithholdingContext.firstMonth(), items);

        assertEquals(0, payslip.getOtherEarning().compareTo(new BigDecimal("500.00")));
        assertEquals(0, payslip.getOtherDeduction().compareTo(new BigDecimal("200.00")));
        assertEquals(0, payslip.getGrossPay().compareTo(new BigDecimal("11300.00")));
        assertEquals(2, payslip.getItems().size());
        assertEquals(0, payslip.getCumulativeTaxable().compareTo(new BigDecimal("4550.00")));
        assertEquals(0, payslip.getTax().compareTo(new BigDecimal("136.50")));
        assertEquals(0, payslip.getNetPay().compareTo(new BigDecimal("9413.50")));
    }

    @Test
    @DisplayName("停用薪资项不参与计薪")
    void shouldIgnoreDisabledPayrollItem() {
        PayrollItem disabled = PayrollItem.create("MEAL_ALLOWANCE", "餐补", HrStatus.ITEM_EARNING,
                new BigDecimal("500"), null);
        disabled.changeStatus(HrStatus.PAYROLL_ITEM_DISABLED);

        Payslip payslip = Payslip.build(employee("10000", "0", "10000"), null,
                new HrPayrollRates(), WithholdingContext.firstMonth(), List.of(disabled));

        assertEquals(0, payslip.getOtherEarning().compareTo(BigDecimal.ZERO));
        assertEquals(0, payslip.getGrossPay().compareTo(new BigDecimal("10000.00")));
        assertEquals(0, payslip.getItems().size());
    }

    @Test
    @DisplayName("实发按发放币种与汇率折算")
    void shouldSettleToPayoutCurrency() {
        Payslip payslip = Payslip.build(employee("10000", "1000", "10000"), null, new HrPayrollRates());

        payslip.settle("USD", new BigDecimal("7.2"));

        assertEquals("USD", payslip.getCurrency());
        assertEquals(0, payslip.getExchangeRate().compareTo(new BigDecimal("7.2000")));
        assertEquals(0, payslip.getPayableAmount().compareTo(payslip.getNetPay().multiply(new BigDecimal("7.2"))));
    }

    @Test
    @DisplayName("年度累计预扣率表按速算扣除数计算")
    void shouldCalculateAnnualTax() {
        assertEquals(0, WithholdingContext.annualTax(new BigDecimal("36000")).compareTo(new BigDecimal("1080.00")));
        assertEquals(0, WithholdingContext.annualTax(new BigDecimal("100000")).compareTo(new BigDecimal("7480.00")));
        assertEquals(0, WithholdingContext.annualTax(new BigDecimal("1000000")).compareTo(new BigDecimal("268080.00")));
        assertEquals(0, WithholdingContext.annualTax(BigDecimal.ZERO).compareTo(BigDecimal.ZERO));
    }

    /**
     * 构造员工。
     *
     * @param base 基本工资
     * @param allowance 津贴
     * @param socialBase 社保基数
     * @return 员工
     */
    private Employee employee(String base, String allowance, String socialBase) {
        Employee employee = new Employee();
        employee.setEmployeeNo("E001");
        employee.setName("张三");
        employee.setOrgCode("ORG-01");
        employee.setHireDate(LocalDate.of(2026, 1, 1));
        employee.setStatus(HrStatus.EMPLOYEE_ACTIVE);
        employee.setBaseSalary(new BigDecimal(base));
        employee.setAllowance(new BigDecimal(allowance));
        employee.setSocialBase(new BigDecimal(socialBase));
        return employee;
    }

    /**
     * 构造考勤汇总。
     *
     * @return 考勤
     */
    private AttendanceSummary attendance() {
        AttendanceSummary attendance = new AttendanceSummary();
        attendance.setEmployeeNo("E001");
        attendance.setPeriod("2026-11");
        attendance.setWorkDays(new BigDecimal("21.75"));
        attendance.setActualDays(new BigDecimal("20.75"));
        attendance.setLeaveHours(new BigDecimal("8"));
        attendance.setOvertimeHours(new BigDecimal("8"));
        attendance.setAbsentDays(BigDecimal.ONE);
        return attendance;
    }
}
