package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.common.HrPayrollProperties;
import com.bluewhale.erp.finance.application.command.AutoVoucherCommand;
import com.bluewhale.erp.finance.application.service.AutoVoucherAppService;
import com.bluewhale.erp.hr.application.command.PayrollCreateCommand;
import com.bluewhale.erp.hr.application.service.PayrollAppService;
import com.bluewhale.erp.hr.application.view.PayrollRunView;
import com.bluewhale.erp.hr.domain.model.AttendanceSummary;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrPayrollRates;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.PayrollRun;
import com.bluewhale.erp.hr.domain.model.PayrollItem;
import com.bluewhale.erp.hr.domain.model.Payslip;
import com.bluewhale.erp.hr.domain.model.SpecialDeduction;
import com.bluewhale.erp.hr.domain.model.WithholdingContext;
import com.bluewhale.erp.hr.domain.repository.AttendanceRepository;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.PayrollItemRepository;
import com.bluewhale.erp.hr.domain.repository.PayrollRepository;
import com.bluewhale.erp.hr.domain.repository.SpecialDeductionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 薪资批次应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class PayrollAppServiceImpl implements PayrollAppService {

    /** 期间格式 */
    private static final String PERIOD_PATTERN = "\\d{4}-\\d{2}";

    private final PayrollRepository payrollRepository;

    private final EmployeeRepository employeeRepository;

    private final AttendanceRepository attendanceRepository;

    private final SpecialDeductionRepository specialDeductionRepository;

    private final PayrollItemRepository payrollItemRepository;

    private final AutoVoucherAppService autoVoucherAppService;

    private final HrPayrollProperties payrollProperties;

    @Override
    public PageResult<PayrollRunView> page(HrQuery query) {
        List<PayrollRunView> records = payrollRepository.page(query).stream()
                .map(PayrollRunView::of).toList();
        return PageResult.of(records, payrollRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    public PayrollRunView detail(Long id) {
        return PayrollRunView.of(requireRun(id));
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PayrollRunView create(PayrollCreateCommand command) {
        String period = requirePeriod(command.getPeriod());
        if (payrollRepository.findByPeriod(period).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.PAYROLL_PERIOD_CONFLICT);
        }
        PayrollRun run = new PayrollRun();
        run.setRunNo(payrollRepository.nextRunNo(period));
        run.setPeriod(period);
        run.setCurrency(normalizeCurrency(command.getCurrency()));
        run.setExchangeRate(normalizeRate(command.getExchangeRate()));
        run.setStatus(HrStatus.PAYROLL_DRAFT);
        run.setRemark(command.getRemark());
        run.setTotalGross(BigDecimal.ZERO);
        run.setTotalSocialInsurance(BigDecimal.ZERO);
        run.setTotalHousingFund(BigDecimal.ZERO);
        run.setTotalTax(BigDecimal.ZERO);
        run.setTotalNet(BigDecimal.ZERO);
        payrollRepository.insert(run);
        return PayrollRunView.of(run);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PayrollRunView calculate(Long id) {
        PayrollRun run = requireRun(id);
        List<Employee> employees = employeeRepository.listActive();
        Map<String, AttendanceSummary> attendanceMap = new HashMap<>();
        for (AttendanceSummary attendance : attendanceRepository.listByPeriod(run.getPeriod())) {
            attendanceMap.put(attendance.getEmployeeNo(), attendance);
        }
        Map<String, List<Payslip>> priorMap = new HashMap<>();
        for (Payslip payslip : payrollRepository.listPayslipsBefore(run.getPeriod())) {
            priorMap.computeIfAbsent(payslip.getEmployeeNo(), key -> new ArrayList<>()).add(payslip);
        }
        Map<String, BigDecimal> specialMap = new HashMap<>();
        for (SpecialDeduction deduction : specialDeductionRepository.listEnabled()) {
            specialMap.merge(deduction.getEmployeeNo(), zero(deduction.getMonthlyAmount()), BigDecimal::add);
        }
        int monthIndex = YearMonth.parse(run.getPeriod()).getMonthValue();
        List<PayrollItem> payrollItems = payrollItemRepository.listEnabled();
        List<Payslip> payslips = new ArrayList<>();
        for (Employee employee : employees) {
            Payslip payslip = Payslip.build(employee, attendanceMap.get(employee.getEmployeeNo()), rates(),
                    withholding(priorMap.get(employee.getEmployeeNo()), monthIndex,
                            specialMap.get(employee.getEmployeeNo())), payrollItems);
            payslip.settle(run.getCurrency(), run.getExchangeRate());
            payslips.add(payslip);
        }
        run.calculate(payslips);
        payrollRepository.savePayslips(run);
        payrollRepository.update(run);
        return PayrollRunView.of(run);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PayrollRunView approve(Long id, Long operatorId) {
        PayrollRun run = requireRun(id);
        run.approve();
        AutoVoucherCommand command = new AutoVoucherCommand();
        command.setSourceType(HrStatus.SOURCE_PAYROLL_ACCRUAL);
        command.setSourceId(run.getRunNo());
        command.setVoucherDate(YearMonth.parse(run.getPeriod()).atEndOfMonth());
        command.setAmount(run.getTotalGross());
        command.setOperatorId(operatorId);
        command.setRemark("薪资计提 " + run.getPeriod());
        autoVoucherAppService.postPayrollAccrual(command);
        payrollRepository.update(run);
        return PayrollRunView.of(run);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PayrollRunView pay(Long id, Long operatorId) {
        PayrollRun run = requireRun(id);
        run.pay();
        AutoVoucherCommand command = new AutoVoucherCommand();
        command.setSourceType(HrStatus.SOURCE_PAYROLL_PAYMENT);
        command.setSourceId(run.getRunNo());
        command.setVoucherDate(YearMonth.parse(run.getPeriod()).atEndOfMonth());
        command.setAmount(run.getTotalGross());
        command.setNetAmount(run.getTotalNet());
        command.setTaxAmount(run.getTotalTax());
        command.setWithholdingAmount(run.getTotalSocialInsurance().add(run.getTotalHousingFund()));
        command.setOperatorId(operatorId);
        command.setRemark("薪资发放 " + run.getPeriod());
        autoVoucherAppService.postPayrollPayment(command);
        payrollRepository.update(run);
        return PayrollRunView.of(run);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PayrollRunView close(Long id) {
        PayrollRun run = requireRun(id);
        run.close();
        payrollRepository.update(run);
        return PayrollRunView.of(run);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public PayrollRunView cancel(Long id) {
        PayrollRun run = requireRun(id);
        run.cancel();
        payrollRepository.update(run);
        return PayrollRunView.of(run);
    }

    @Override
    public String exportBankFile(Long id) {
        PayrollRun run = requireRun(id);
        run.ensureBankFileExportable();
        List<Payslip> payslips = run.getPayslips() == null ? List.of() : run.getPayslips();
        if (payslips.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "薪资批次没有工资条，无法导出代发文件");
        }
        Map<String, Employee> employeeMap = employeeRepository
                .listByEmployeeNos(payslips.stream().map(Payslip::getEmployeeNo).toList()).stream()
                .collect(Collectors.toMap(Employee::getEmployeeNo, item -> item, (left, right) -> left));
        List<String> missing = payslips.stream()
                .filter(payslip -> {
                    Employee employee = employeeMap.get(payslip.getEmployeeNo());
                    return employee == null || !employee.hasSettlementAccount();
                })
                .map(Payslip::getEmployeeNo)
                .toList();
        if (!missing.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID,
                    "以下员工未维护开户银行或银行账号：" + String.join("，", missing));
        }
        StringBuilder csv = new StringBuilder("\uFEFF员工编号,员工姓名,开户银行,银行账号,发放金额,币种\r\n");
        for (Payslip payslip : payslips) {
            Employee employee = employeeMap.get(payslip.getEmployeeNo());
            BigDecimal amount = payslip.getPayableAmount() == null ? payslip.getNetPay() : payslip.getPayableAmount();
            csv.append(csvCell(payslip.getEmployeeNo())).append(',')
                    .append(csvCell(employee.getName())).append(',')
                    .append(csvCell(employee.getBankName())).append(',')
                    .append(csvCell(employee.getBankAccount())).append(',')
                    .append(csvCell(zero(amount).toPlainString())).append(',')
                    .append(csvCell(payslip.getCurrency() == null ? "CNY" : payslip.getCurrency()))
                    .append("\r\n");
        }
        return csv.toString();
    }

    @Override
    public PageResult<PayrollRunView> myPayslips(Long userId, HrQuery query) {
        Employee employee = employeeRepository.findByUserId(userId)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.EMPLOYEE_NOT_FOUND,
                        "当前账号未关联员工档案"));
        List<PayrollRunView> records = payrollRepository.pageByEmployee(employee.getEmployeeNo(), query).stream()
                .map(PayrollRunView::of).toList();
        return PageResult.of(records, payrollRepository.countByEmployee(employee.getEmployeeNo(), query),
                query.getCurrent(), query.getSize());
    }

    /**
     * 查询薪资批次，不存在按 404 处理。
     *
     * @param id 主键
     * @return 薪资批次
     */
    private PayrollRun requireRun(Long id) {
        return payrollRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.PAYROLL_NOT_FOUND));
    }

    /**
     * 由配置装配薪资参数。
     *
     * @return 薪资参数
     */
    private HrPayrollRates rates() {
        HrPayrollRates rates = new HrPayrollRates();
        rates.setSocialInsuranceRate(payrollProperties.getSocialInsuranceRate());
        rates.setHousingFundRate(payrollProperties.getHousingFundRate());
        rates.setTaxThreshold(payrollProperties.getTaxThreshold());
        rates.setOvertimeMultiplier(payrollProperties.getOvertimeMultiplier());
        rates.setMonthlyWorkDays(payrollProperties.getMonthlyWorkDays());
        rates.setDailyHours(payrollProperties.getDailyHours());
        return rates;
    }

    /**
     * 由同年度历史工资条与本月专项附加扣除构造累计预扣上下文。
     *
     * @param priorPayslips  本月之前本年度的工资条（可为空）
     * @param monthIndex     当前计薪月份（1–12）
     * @param specialDeduction 本月专项附加扣除
     * @return 累计预扣上下文
     */
    private WithholdingContext withholding(List<Payslip> priorPayslips, int monthIndex,
                                           BigDecimal specialDeduction) {
        BigDecimal income = BigDecimal.ZERO;
        BigDecimal deduction = BigDecimal.ZERO;
        BigDecimal tax = BigDecimal.ZERO;
        if (priorPayslips != null) {
            for (Payslip payslip : priorPayslips) {
                income = income.add(zero(payslip.getGrossPay()));
                deduction = deduction.add(zero(payslip.getSocialInsurance()))
                        .add(zero(payslip.getHousingFund()))
                        .add(zero(payslip.getSpecialDeduction()));
                tax = tax.add(zero(payslip.getTax()));
            }
        }
        return WithholdingContext.of(income, deduction, tax, monthIndex, zero(specialDeduction));
    }

    /**
     * 空值转零。
     *
     * @param value 数值
     * @return 非空数值
     */
    private static BigDecimal zero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    /**
     * 规范化结算币种（默认 CNY，三位大写字母）。
     *
     * @param currency 结算币种
     * @return 规范化币种
     */
    private String normalizeCurrency(String currency) {
        String value = currency == null || currency.isBlank() ? "CNY" : currency.trim().toUpperCase(Locale.ROOT);
        if (!value.matches("[A-Z]{3}")) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "币种应为 3 位字母代码");
        }
        return value;
    }

    /**
     * 规范化汇率（默认 1，必须大于 0）。
     *
     * @param exchangeRate 汇率
     * @return 规范化汇率
     */
    private BigDecimal normalizeRate(BigDecimal exchangeRate) {
        BigDecimal value = exchangeRate == null ? BigDecimal.ONE : exchangeRate;
        if (value.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "汇率必须大于 0");
        }
        return value.setScale(6, RoundingMode.HALF_UP);
    }

    /**
     * CSV 单元格转义：加引号并转义双引号，同时规避公式注入。
     *
     * @param value 原值
     * @return 转义值
     */
    private String csvCell(String value) {
        String text = value == null ? "" : value;
        if (!text.isEmpty() && "=+-@\t\r".indexOf(text.charAt(0)) >= 0) {
            text = "'" + text;
        }
        return "\"" + text.replace("\"", "\"\"") + "\"";
    }

    /**
     * 校验期间格式并去除空白。
     *
     * @param period 期间
     * @return 规范化期间
     */
    private String requirePeriod(String period) {
        String value = period == null ? "" : period.trim();
        if (!value.matches(PERIOD_PATTERN)) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "薪资期间格式应为 YYYY-MM");
        }
        return value;
    }
}
