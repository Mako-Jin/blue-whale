package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.SalaryAdjustmentFromPerformanceCommand;
import com.bluewhale.erp.hr.application.service.SalaryAdjustmentAppService;
import com.bluewhale.erp.hr.application.view.SalaryAdjustmentGenerationView;
import com.bluewhale.erp.hr.application.view.SalaryAdjustmentView;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.PerfResult;
import com.bluewhale.erp.hr.domain.model.PerformanceCycle;
import com.bluewhale.erp.hr.domain.model.SalaryAdjustment;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.PerformanceRepository;
import com.bluewhale.erp.hr.domain.repository.SalaryAdjustmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * 绩效联动调薪应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class SalaryAdjustmentAppServiceImpl implements SalaryAdjustmentAppService {

    /** 默认绩效等级调薪比例：A/B/C/D（正为涨薪，负为降薪） */
    private static final Map<String, BigDecimal> DEFAULT_GRADE_RATIOS = Map.of(
            "A", new BigDecimal("0.10"),
            "B", new BigDecimal("0.05"),
            "C", BigDecimal.ZERO,
            "D", new BigDecimal("-0.05"));

    /** 金额精度 */
    private static final int MONEY_SCALE = 2;

    /** 备注长度上限（与表结构 varchar(255) 对齐） */
    private static final int REMARK_MAX_LENGTH = 255;

    private final SalaryAdjustmentRepository salaryAdjustmentRepository;

    private final EmployeeRepository employeeRepository;

    private final PerformanceRepository performanceRepository;

    @Override
    public PageResult<SalaryAdjustmentView> page(HrQuery query) {
        List<SalaryAdjustmentView> records = salaryAdjustmentRepository.page(query).stream()
                .map(SalaryAdjustmentView::of).toList();
        return PageResult.of(records, salaryAdjustmentRepository.count(query), query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SalaryAdjustmentGenerationView generateFromPerformance(
            SalaryAdjustmentFromPerformanceCommand command) {
        PerformanceCycle cycle = performanceRepository.findById(command.getCycleId())
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.PERFORMANCE_CYCLE_NOT_FOUND));
        List<PerfResult> results = performanceRepository.listResults(cycle.getId());
        if (results == null || results.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.HR_INVALID, "绩效周期尚未汇总结果，无法生成调薪建议");
        }
        int adjustYear = command.getAdjustYear();
        Map<String, BigDecimal> ratios = resolveRatios(command.getGradeRatios());
        List<SalaryAdjustmentView> created = new ArrayList<>();
        List<SalaryAdjustmentGenerationView.Skipped> skipped = new ArrayList<>();
        for (PerfResult result : results) {
            BigDecimal ratio = ratioOf(result.getGrade(), ratios);
            if (ratio == null) {
                skipped.add(SalaryAdjustmentGenerationView.Skipped.of(result.getEmployeeNo(),
                        result.getEmployeeName(), result.getGrade(), "绩效等级无对应比例"));
                continue;
            }
            Optional<Employee> employeeOpt = employeeRepository.findByEmployeeNo(result.getEmployeeNo());
            if (employeeOpt.isEmpty()) {
                skipped.add(SalaryAdjustmentGenerationView.Skipped.of(result.getEmployeeNo(),
                        result.getEmployeeName(), result.getGrade(), "员工不存在"));
                continue;
            }
            if (salaryAdjustmentRepository.findByEmployeeAndYear(result.getEmployeeNo(), adjustYear)
                    .isPresent()) {
                skipped.add(SalaryAdjustmentGenerationView.Skipped.of(result.getEmployeeNo(),
                        result.getEmployeeName(), result.getGrade(), "该员工该年度调薪建议已存在"));
                continue;
            }
            Employee employee = employeeOpt.get();
            BigDecimal current = employee.getBaseSalary() == null
                    ? BigDecimal.ZERO : employee.getBaseSalary().setScale(MONEY_SCALE, RoundingMode.HALF_UP);
            BigDecimal amount = current.multiply(ratio).setScale(MONEY_SCALE, RoundingMode.HALF_UP);
            if (current.add(amount).signum() < 0) {
                skipped.add(SalaryAdjustmentGenerationView.Skipped.of(result.getEmployeeNo(),
                        result.getEmployeeName(), result.getGrade(), "调薪后基本工资为负"));
                continue;
            }
            SalaryAdjustment adjustment = SalaryAdjustment.create(employee.getEmployeeNo(), employee.getName(),
                    cycle.getId(), cycle.getCycleNo(), adjustYear, result.getGrade(), current, ratio,
                    command.getEffectiveDate(), normalizeRemark(command.getRemark()));
            salaryAdjustmentRepository.insert(adjustment);
            created.add(SalaryAdjustmentView.of(adjustment));
        }
        return SalaryAdjustmentGenerationView.of(created, skipped);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SalaryAdjustmentView effective(Long id) {
        SalaryAdjustment adjustment = requireAdjustment(id);
        adjustment.effective();
        Employee employee = employeeRepository.findByEmployeeNo(adjustment.getEmployeeNo())
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.EMPLOYEE_NOT_FOUND, "员工编号不存在"));
        employee.setBaseSalary(adjustment.getNewBaseSalary());
        employeeRepository.update(employee);
        salaryAdjustmentRepository.update(adjustment);
        return SalaryAdjustmentView.of(adjustment);
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public SalaryAdjustmentView cancel(Long id) {
        SalaryAdjustment adjustment = requireAdjustment(id);
        adjustment.cancel();
        salaryAdjustmentRepository.update(adjustment);
        return SalaryAdjustmentView.of(adjustment);
    }

    /**
     * 合并默认与自定义等级比例，键统一大写。
     *
     * @param overrides 自定义比例
     * @return 等级比例
     */
    private static Map<String, BigDecimal> resolveRatios(Map<String, BigDecimal> overrides) {
        Map<String, BigDecimal> ratios = new LinkedHashMap<>(DEFAULT_GRADE_RATIOS);
        if (overrides != null) {
            overrides.forEach((grade, ratio) -> {
                if (grade == null || grade.isBlank() || ratio == null) {
                    throw ErpErrorCode.exception(ErpErrorCode.SALARY_ADJUST_INVALID, "绩效等级比例必须为非空数值");
                }
                ratios.put(grade.trim().toUpperCase(Locale.ROOT), ratio);
            });
        }
        return ratios;
    }

    /**
     * 按绩效等级取调薪比例。
     *
     * @param grade  绩效等级
     * @param ratios 等级比例
     * @return 比例；无对应等级时返回空
     */
    private static BigDecimal ratioOf(String grade, Map<String, BigDecimal> ratios) {
        if (grade == null || grade.isBlank()) {
            return null;
        }
        return ratios.get(grade.trim().toUpperCase(Locale.ROOT));
    }

    /**
     * 归一化备注：去空格并按列宽截断。
     *
     * @param remark 原始备注
     * @return 归一化备注
     */
    private static String normalizeRemark(String remark) {
        if (remark == null || remark.isBlank()) {
            return null;
        }
        String value = remark.trim();
        return value.length() > REMARK_MAX_LENGTH ? value.substring(0, REMARK_MAX_LENGTH) : value;
    }

    /**
     * 查询调薪建议，不存在按 404 处理。
     *
     * @param id 主键
     * @return 调薪建议
     */
    private SalaryAdjustment requireAdjustment(Long id) {
        return salaryAdjustmentRepository.findById(id)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.SALARY_ADJUST_NOT_FOUND));
    }
}
