package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.SalaryAdjustmentFromPerformanceCommand;
import com.bluewhale.erp.hr.application.view.SalaryAdjustmentGenerationView;
import com.bluewhale.erp.hr.application.view.SalaryAdjustmentView;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.PerfResult;
import com.bluewhale.erp.hr.domain.model.PerformanceCycle;
import com.bluewhale.erp.hr.domain.model.SalaryAdjustment;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.PerformanceRepository;
import com.bluewhale.erp.hr.domain.repository.SalaryAdjustmentRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link SalaryAdjustmentAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class SalaryAdjustmentAppServiceImplTest {

    private final SalaryAdjustmentRepository salaryAdjustmentRepository =
            mock(SalaryAdjustmentRepository.class);

    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);

    private final PerformanceRepository performanceRepository = mock(PerformanceRepository.class);

    private final SalaryAdjustmentAppServiceImpl service = new SalaryAdjustmentAppServiceImpl(
            salaryAdjustmentRepository, employeeRepository, performanceRepository);

    @Test
    @DisplayName("按绩效等级比例生成调薪建议并跳过已存在记录")
    void shouldGenerateFromPerformance() {
        when(performanceRepository.findById(5L)).thenReturn(Optional.of(cycle()));
        when(performanceRepository.listResults(5L)).thenReturn(List.of(
                result("E001", "张三", "A"), result("E002", "李四", "B")));
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(employee("E001", "张三", "10000")));
        when(employeeRepository.findByEmployeeNo("E002")).thenReturn(Optional.of(employee("E002", "李四", "20000")));
        when(salaryAdjustmentRepository.findByEmployeeAndYear("E001", 2026)).thenReturn(Optional.empty());
        when(salaryAdjustmentRepository.findByEmployeeAndYear("E002", 2026))
                .thenReturn(Optional.of(new SalaryAdjustment()));

        SalaryAdjustmentGenerationView view = service.generateFromPerformance(generateCommand(null));

        assertEquals(1, view.getCreatedCount());
        assertEquals(1, view.getSkippedCount());
        assertEquals(0, view.getCreated().get(0).getAdjustAmount().compareTo(new BigDecimal("1000.00")));
        assertEquals(0, view.getCreated().get(0).getNewBaseSalary().compareTo(new BigDecimal("11000.00")));
        assertEquals("该员工该年度调薪建议已存在", view.getSkipped().get(0).getReason());
        verify(salaryAdjustmentRepository).insert(any(SalaryAdjustment.class));
    }

    @Test
    @DisplayName("自定义等级比例覆盖默认值")
    void shouldUseCustomRatio() {
        when(performanceRepository.findById(5L)).thenReturn(Optional.of(cycle()));
        when(performanceRepository.listResults(5L)).thenReturn(List.of(result("E001", "张三", "A")));
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(employee("E001", "张三", "10000")));
        when(salaryAdjustmentRepository.findByEmployeeAndYear("E001", 2026)).thenReturn(Optional.empty());

        SalaryAdjustmentGenerationView view = service.generateFromPerformance(
                generateCommand(Map.of("A", new BigDecimal("0.20"))));

        assertEquals(1, view.getCreatedCount());
        assertEquals(0, view.getCreated().get(0).getAdjustAmount().compareTo(new BigDecimal("2000.00")));
        assertEquals(0, view.getCreated().get(0).getNewBaseSalary().compareTo(new BigDecimal("12000.00")));
    }

    @Test
    @DisplayName("等级无对应比例与员工不存在均跳过生成")
    void shouldSkipUnknownGradeAndMissingEmployee() {
        when(performanceRepository.findById(5L)).thenReturn(Optional.of(cycle()));
        when(performanceRepository.listResults(5L)).thenReturn(List.of(
                result("E001", "张三", "Z"), result("E404", "王五", "A")));
        when(employeeRepository.findByEmployeeNo("E404")).thenReturn(Optional.empty());

        SalaryAdjustmentGenerationView view = service.generateFromPerformance(generateCommand(null));

        assertEquals(0, view.getCreatedCount());
        assertEquals(2, view.getSkippedCount());
        assertEquals("绩效等级无对应比例", view.getSkipped().get(0).getReason());
        assertEquals("员工不存在", view.getSkipped().get(1).getReason());
        verify(salaryAdjustmentRepository, never()).insert(any());
    }

    @Test
    @DisplayName("绩效周期尚未汇总结果拒绝生成")
    void shouldRejectGenerationWithoutResults() {
        when(performanceRepository.findById(5L)).thenReturn(Optional.of(cycle()));
        when(performanceRepository.listResults(5L)).thenReturn(List.of());

        BizException exception = assertThrows(BizException.class,
                () -> service.generateFromPerformance(generateCommand(null)));

        assertEquals(ErpErrorCode.HR_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("绩效周期不存在按 404 处理")
    void shouldRejectGenerationOfMissingCycle() {
        when(performanceRepository.findById(5L)).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.PERFORMANCE_CYCLE_NOT_FOUND, assertThrows(BizException.class,
                () -> service.generateFromPerformance(generateCommand(null))).getCode());
    }

    @Test
    @DisplayName("调薪生效凭证回写员工基本工资")
    void shouldEffectiveAndUpdateEmployeeSalary() {
        SalaryAdjustment adjustment = adjustment();
        Employee employee = employee("E001", "张三", "10000");
        when(salaryAdjustmentRepository.findById(1L)).thenReturn(Optional.of(adjustment));
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(employee));

        SalaryAdjustmentView view = service.effective(1L);

        assertEquals(HrStatus.ADJUST_EFFECTIVE, view.getStatus());
        assertEquals(0, employee.getBaseSalary().compareTo(new BigDecimal("11000.00")));
        verify(employeeRepository).update(employee);
        verify(salaryAdjustmentRepository).update(adjustment);
    }

    @Test
    @DisplayName("非草稿调薪建议生效拒绝")
    void shouldRejectEffectiveOfNonDraft() {
        SalaryAdjustment adjustment = adjustment();
        adjustment.effective();
        when(salaryAdjustmentRepository.findById(1L)).thenReturn(Optional.of(adjustment));

        assertEquals(ErpErrorCode.HR_STATE_CONFLICT, assertThrows(BizException.class,
                () -> service.effective(1L)).getCode());
        verify(employeeRepository, never()).update(any());
    }

    @Test
    @DisplayName("草稿调薪建议可取消")
    void shouldCancelDraft() {
        SalaryAdjustment adjustment = adjustment();
        when(salaryAdjustmentRepository.findById(1L)).thenReturn(Optional.of(adjustment));

        SalaryAdjustmentView view = service.cancel(1L);

        assertEquals(HrStatus.ADJUST_CANCELLED, view.getStatus());
        verify(salaryAdjustmentRepository).update(adjustment);
    }

    @Test
    @DisplayName("调薪建议不存在按 404 处理")
    void shouldRejectMissingAdjustment() {
        when(salaryAdjustmentRepository.findById(1L)).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.SALARY_ADJUST_NOT_FOUND, assertThrows(BizException.class,
                () -> service.effective(1L)).getCode());
        assertEquals(ErpErrorCode.SALARY_ADJUST_NOT_FOUND, assertThrows(BizException.class,
                () -> service.cancel(1L)).getCode());
    }

    @Test
    @DisplayName("调薪建议按条件分页")
    void shouldPage() {
        HrQuery query = new HrQuery();
        when(salaryAdjustmentRepository.page(query)).thenReturn(List.of(adjustment()));
        when(salaryAdjustmentRepository.count(query)).thenReturn(1L);

        PageResult<SalaryAdjustmentView> page = service.page(query);

        assertEquals(1, page.getRecords().size());
        assertEquals(1L, page.getTotal());
    }

    /**
     * 构造绩效周期。
     *
     * @return 绩效周期
     */
    private PerformanceCycle cycle() {
        PerformanceCycle cycle = new PerformanceCycle();
        cycle.setId(5L);
        cycle.setCycleNo("PC-2026-0001");
        cycle.setName("2026 年度考核");
        cycle.setPeriod("2026-12");
        cycle.setStatus(HrStatus.CYCLE_CLOSED);
        return cycle;
    }

    /**
     * 构造绩效结果。
     *
     * @param employeeNo 员工编号
     * @param name       姓名
     * @param grade      等级
     * @return 绩效结果
     */
    private PerfResult result(String employeeNo, String name, String grade) {
        PerfResult result = new PerfResult();
        result.setEmployeeNo(employeeNo);
        result.setEmployeeName(name);
        result.setTotalScore(new BigDecimal("90.00"));
        result.setGrade(grade);
        return result;
    }

    /**
     * 构造按绩效生成调薪建议命令。
     *
     * @param ratios 等级比例
     * @return 命令
     */
    private SalaryAdjustmentFromPerformanceCommand generateCommand(Map<String, BigDecimal> ratios) {
        SalaryAdjustmentFromPerformanceCommand command = new SalaryAdjustmentFromPerformanceCommand();
        command.setCycleId(5L);
        command.setAdjustYear(2026);
        command.setGradeRatios(ratios);
        command.setEffectiveDate(LocalDate.of(2026, 1, 1));
        return command;
    }

    /**
     * 构造员工。
     *
     * @param employeeNo 员工编号
     * @param name       姓名
     * @param baseSalary 月基本工资
     * @return 员工
     */
    private Employee employee(String employeeNo, String name, String baseSalary) {
        Employee employee = new Employee();
        employee.setEmployeeNo(employeeNo);
        employee.setName(name);
        employee.setBaseSalary(new BigDecimal(baseSalary));
        return employee;
    }

    /**
     * 构造草稿调薪建议。
     *
     * @return 调薪建议
     */
    private SalaryAdjustment adjustment() {
        SalaryAdjustment adjustment = SalaryAdjustment.create("E001", "张三", 5L, "PC-2026-0001", 2026, "A",
                new BigDecimal("10000"), new BigDecimal("0.10"), LocalDate.of(2026, 1, 1), null);
        adjustment.setId(1L);
        return adjustment;
    }
}
