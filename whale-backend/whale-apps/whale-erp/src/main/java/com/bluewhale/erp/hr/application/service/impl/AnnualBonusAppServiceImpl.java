package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.AutoVoucherCommand;
import com.bluewhale.erp.finance.application.service.AutoVoucherAppService;
import com.bluewhale.erp.hr.application.command.AnnualBonusCreateCommand;
import com.bluewhale.erp.hr.application.command.BonusFromPerformanceCommand;
import com.bluewhale.erp.hr.application.service.AnnualBonusAppService;
import com.bluewhale.erp.hr.application.view.AnnualBonusView;
import com.bluewhale.erp.hr.application.view.BonusGenerationView;
import com.bluewhale.erp.hr.domain.model.AnnualBonus;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.PerfResult;
import com.bluewhale.erp.hr.domain.model.PerformanceCycle;
import com.bluewhale.erp.hr.domain.repository.AnnualBonusRepository;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.PerformanceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * 年终奖应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class AnnualBonusAppServiceImpl implements AnnualBonusAppService {

    /** 默认绩效等级系数：A/B/C/D */
    private static final Map<String, BigDecimal> DEFAULT_GRADE_COEFFICIENTS = Map.of(
            "A", new BigDecimal("1.5"),
            "B", new BigDecimal("1.2"),
            "C", new BigDecimal("1.0"),
            "D", new BigDecimal("0.5"));

    /** 备注长度上限（与表结构 varchar(255) 对齐） */
    private static final int REMARK_MAX_LENGTH = 255;

    private final AnnualBonusRepository annualBonusRepository;

    private final EmployeeRepository employeeRepository;

    private final AutoVoucherAppService autoVoucherAppService;

    private final PerformanceRepository performanceRepository;

    @Override
    public PageResult<AnnualBonusView> page(HrQuery query) {
        List<AnnualBonusView> records = annualBonusRepository.page(query).stream()
                .map(AnnualBonusView::of).toList();
        return PageResult.of(records, annualBonusRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public AnnualBonusView create(AnnualBonusCreateCommand command) {
        Employee employee = employeeRepository.findByEmployeeNo(command.getEmployeeNo().trim())
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.EMPLOYEE_NOT_FOUND, "员工编号不存在"));
        int bonusYear = command.getBonusYear();
        if (annualBonusRepository.findByEmployeeAndYear(employee.getEmployeeNo(), bonusYear).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.BONUS_CONFLICT);
        }
        AnnualBonus bonus = AnnualBonus.create(employee.getEmployeeNo(), employee.getName(), bonusYear,
                command.getAmount(), command.getRemark());
        bonus.setBonusNo(annualBonusRepository.nextBonusNo(bonusYear));
        annualBonusRepository.insert(bonus);
        return AnnualBonusView.of(bonus);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public AnnualBonusView pay(Long id, Long operatorId) {
        AnnualBonus bonus = requireBonus(id);
        bonus.pay();
        String remark = "年终奖 " + bonus.getBonusYear() + " " + bonus.getEmployeeName();
        AutoVoucherCommand accrual = new AutoVoucherCommand();
        accrual.setSourceType(HrStatus.SOURCE_BONUS_ACCRUAL);
        accrual.setSourceId(bonus.getBonusNo());
        accrual.setVoucherDate(LocalDate.now());
        accrual.setAmount(bonus.getAmount());
        accrual.setOperatorId(operatorId);
        accrual.setRemark("年终奖计提 " + remark);
        autoVoucherAppService.postPayrollAccrual(accrual);
        AutoVoucherCommand payment = new AutoVoucherCommand();
        payment.setSourceType(HrStatus.SOURCE_BONUS_PAYMENT);
        payment.setSourceId(bonus.getBonusNo());
        payment.setVoucherDate(LocalDate.now());
        payment.setAmount(bonus.getAmount());
        payment.setNetAmount(bonus.getNetAmount());
        payment.setTaxAmount(bonus.getTax());
        payment.setWithholdingAmount(BigDecimal.ZERO);
        payment.setOperatorId(operatorId);
        payment.setRemark("年终奖发放 " + remark);
        autoVoucherAppService.postPayrollPayment(payment);
        annualBonusRepository.update(bonus);
        return AnnualBonusView.of(bonus);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public AnnualBonusView cancel(Long id) {
        AnnualBonus bonus = requireBonus(id);
        bonus.cancel();
        annualBonusRepository.update(bonus);
        return AnnualBonusView.of(bonus);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public BonusGenerationView generateFromPerformance(BonusFromPerformanceCommand command) {
        PerformanceCycle cycle = performanceRepository.findById(command.getCycleId())
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.PERFORMANCE_CYCLE_NOT_FOUND));
        List<PerfResult> results = performanceRepository.listResults(cycle.getId());
        if (results == null || results.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "绩效周期尚未汇总结果，无法生成年终奖");
        }
        int bonusYear = command.getBonusYear();
        BigDecimal baseAmount = command.getBaseAmount();
        Map<String, BigDecimal> coefficients = resolveCoefficients(command.getGradeCoefficients());
        List<AnnualBonusView> created = new ArrayList<>();
        List<BonusGenerationView.Skipped> skipped = new ArrayList<>();
        for (PerfResult result : results) {
            BigDecimal coefficient = coefficientOf(result.getGrade(), coefficients);
            if (coefficient == null) {
                skipped.add(BonusGenerationView.Skipped.of(result.getEmployeeNo(), result.getEmployeeName(),
                        result.getGrade(), "绩效等级无对应系数"));
                continue;
            }
            BigDecimal amount = baseAmount.multiply(coefficient).setScale(2, RoundingMode.HALF_UP);
            if (amount.signum() <= 0) {
                skipped.add(BonusGenerationView.Skipped.of(result.getEmployeeNo(), result.getEmployeeName(),
                        result.getGrade(), "按系数计算金额不足"));
                continue;
            }
            if (annualBonusRepository.findByEmployeeAndYear(result.getEmployeeNo(), bonusYear).isPresent()) {
                skipped.add(BonusGenerationView.Skipped.of(result.getEmployeeNo(), result.getEmployeeName(),
                        result.getGrade(), "该员工该年度年终奖已存在"));
                continue;
            }
            AnnualBonus bonus = AnnualBonus.create(result.getEmployeeNo(), result.getEmployeeName(), bonusYear,
                    amount, performanceRemark(command.getRemark(), cycle, result));
            bonus.setBonusNo(annualBonusRepository.nextBonusNo(bonusYear));
            annualBonusRepository.insert(bonus);
            created.add(AnnualBonusView.of(bonus));
        }
        return BonusGenerationView.of(created, skipped);
    }

    /**
     * 合并默认与自定义等级系数，键统一大写。
     *
     * @param overrides 自定义系数
     * @return 等级系数
     */
    private static Map<String, BigDecimal> resolveCoefficients(Map<String, BigDecimal> overrides) {
        Map<String, BigDecimal> coefficients = new LinkedHashMap<>(DEFAULT_GRADE_COEFFICIENTS);
        if (overrides != null) {
            overrides.forEach((grade, coefficient) -> {
                if (grade == null || grade.isBlank() || coefficient == null || coefficient.signum() < 0) {
                    throw ErpErrorCode.exception(ErpErrorCode.BONUS_INVALID, "绩效等级系数必须为非负数值");
                }
                coefficients.put(grade.trim().toUpperCase(Locale.ROOT), coefficient);
            });
        }
        return coefficients;
    }

    /**
     * 按绩效等级取系数。
     *
     * @param grade        绩效等级
     * @param coefficients 等级系数
     * @return 系数；无对应等级时返回空
     */
    private static BigDecimal coefficientOf(String grade, Map<String, BigDecimal> coefficients) {
        if (grade == null || grade.isBlank()) {
            return null;
        }
        return coefficients.get(grade.trim().toUpperCase(Locale.ROOT));
    }

    /**
     * 构建绩效联动备注，保留周期与等级以便追溯。
     *
     * @param remark 用户备注
     * @param cycle  绩效周期
     * @param result 绩效结果
     * @return 备注
     */
    private static String performanceRemark(String remark, PerformanceCycle cycle, PerfResult result) {
        String prefix = remark == null || remark.isBlank() ? "绩效联动" : remark.trim();
        String value = prefix + "｜周期 " + cycle.getCycleNo() + "｜等级 " + result.getGrade();
        return value.length() > REMARK_MAX_LENGTH ? value.substring(0, REMARK_MAX_LENGTH) : value;
    }

    /**
     * 查询年终奖，不存在按 404 处理。
     *
     * @param id 主键
     * @return 年终奖
     */
    private AnnualBonus requireBonus(Long id) {
        return annualBonusRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.BONUS_NOT_FOUND));
    }
}
