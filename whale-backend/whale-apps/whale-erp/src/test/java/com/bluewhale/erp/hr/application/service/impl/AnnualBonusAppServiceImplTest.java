package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.AutoVoucherCommand;
import com.bluewhale.erp.finance.application.service.AutoVoucherAppService;
import com.bluewhale.erp.hr.application.command.AnnualBonusCreateCommand;
import com.bluewhale.erp.hr.application.command.BonusFromPerformanceCommand;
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
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link AnnualBonusAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class AnnualBonusAppServiceImplTest {

    private final AnnualBonusRepository annualBonusRepository = mock(AnnualBonusRepository.class);

    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);

    private final AutoVoucherAppService autoVoucherAppService = mock(AutoVoucherAppService.class);

    private final PerformanceRepository performanceRepository = mock(PerformanceRepository.class);

    private final AnnualBonusAppServiceImpl service = new AnnualBonusAppServiceImpl(
            annualBonusRepository, employeeRepository, autoVoucherAppService, performanceRepository);

    @Test
    @DisplayName("建档年终奖：快照员工姓名、生成单号并计算个税")
    void shouldCreate() {
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(employee()));
        when(annualBonusRepository.findByEmployeeAndYear("E001", 2026)).thenReturn(Optional.empty());
        when(annualBonusRepository.nextBonusNo(2026)).thenReturn("AB-2026-0001");

        AnnualBonusView view = service.create(command("E001", 2026, "120000"));

        assertEquals("AB-2026-0001", view.getBonusNo());
        assertEquals("张三", view.getEmployeeName());
        assertEquals(HrStatus.BONUS_DRAFT, view.getStatus());
        assertEquals(0, view.getTax().compareTo(new BigDecimal("11790.00")));
        assertEquals(0, view.getNetAmount().compareTo(new BigDecimal("108210.00")));
        verify(annualBonusRepository).insert(any(AnnualBonus.class));
    }

    @Test
    @DisplayName("员工不存在拒绝建档")
    void shouldRejectMissingEmployee() {
        when(employeeRepository.findByEmployeeNo("E404")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("E404", 2026, "1000")));

        assertEquals(ErpErrorCode.EMPLOYEE_NOT_FOUND, exception.getCode());
        verify(annualBonusRepository, never()).insert(any());
    }

    @Test
    @DisplayName("同一员工同一纳税年度重复建档拒绝")
    void shouldRejectDuplicate() {
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(employee()));
        when(annualBonusRepository.findByEmployeeAndYear("E001", 2026))
                .thenReturn(Optional.of(new AnnualBonus()));

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("E001", 2026, "1000")));

        assertEquals(ErpErrorCode.BONUS_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("发放年终奖生成计提与发放凭证")
    void shouldPayWithVouchers() {
        AnnualBonus bonus = bonus();
        when(annualBonusRepository.findById(1L)).thenReturn(Optional.of(bonus));

        AnnualBonusView view = service.pay(1L, 9L);

        assertEquals(HrStatus.BONUS_PAID, view.getStatus());
        verify(autoVoucherAppService).postPayrollAccrual(any(AutoVoucherCommand.class));
        verify(autoVoucherAppService).postPayrollPayment(any(AutoVoucherCommand.class));
        verify(annualBonusRepository).update(bonus);
    }

    @Test
    @DisplayName("年终奖不存在按 404 处理")
    void shouldRejectMissingBonus() {
        when(annualBonusRepository.findById(1L)).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.BONUS_NOT_FOUND, assertThrows(BizException.class,
                () -> service.pay(1L, 9L)).getCode());
        assertEquals(ErpErrorCode.BONUS_NOT_FOUND, assertThrows(BizException.class,
                () -> service.cancel(1L)).getCode());
    }

    @Test
    @DisplayName("已计税年终奖可取消")
    void shouldCancel() {
        AnnualBonus bonus = bonus();
        when(annualBonusRepository.findById(1L)).thenReturn(Optional.of(bonus));

        AnnualBonusView view = service.cancel(1L);

        assertEquals(HrStatus.BONUS_CANCELLED, view.getStatus());
        verify(annualBonusRepository).update(bonus);
    }

    @Test
    @DisplayName("年终奖按条件分页")
    void shouldPage() {
        HrQuery query = new HrQuery();
        when(annualBonusRepository.page(query)).thenReturn(List.of(bonus()));
        when(annualBonusRepository.count(query)).thenReturn(1L);

        PageResult<AnnualBonusView> page = service.page(query);

        assertEquals(1, page.getRecords().size());
        assertEquals(1L, page.getTotal());
    }

    @Test
    @DisplayName("按绩效等级系数生成年终奖并跳过已存在记录")
    void shouldGenerateFromPerformance() {
        when(performanceRepository.findById(5L)).thenReturn(Optional.of(cycle()));
        when(performanceRepository.listResults(5L)).thenReturn(List.of(
                result("E001", "张三", "A"), result("E002", "李四", "B")));
        when(annualBonusRepository.findByEmployeeAndYear("E001", 2026)).thenReturn(Optional.empty());
        when(annualBonusRepository.findByEmployeeAndYear("E002", 2026))
                .thenReturn(Optional.of(new AnnualBonus()));
        when(annualBonusRepository.nextBonusNo(2026)).thenReturn("AB-2026-0001");

        BonusGenerationView view = service.generateFromPerformance(generateCommand(null));

        assertEquals(1, view.getCreatedCount());
        assertEquals(1, view.getSkippedCount());
        assertEquals(0, view.getCreated().get(0).getAmount().compareTo(new BigDecimal("15000.00")));
        assertTrue(view.getCreated().get(0).getRemark().contains("PC-2026-0001"));
        assertTrue(view.getCreated().get(0).getRemark().contains("A"));
        assertEquals("该员工该年度年终奖已存在", view.getSkipped().get(0).getReason());
        verify(annualBonusRepository).insert(any(AnnualBonus.class));
    }

    @Test
    @DisplayName("自定义等级系数覆盖默认值")
    void shouldUseCustomCoefficient() {
        when(performanceRepository.findById(5L)).thenReturn(Optional.of(cycle()));
        when(performanceRepository.listResults(5L)).thenReturn(List.of(result("E001", "张三", "A")));
        when(annualBonusRepository.findByEmployeeAndYear("E001", 2026)).thenReturn(Optional.empty());
        when(annualBonusRepository.nextBonusNo(2026)).thenReturn("AB-2026-0001");

        BonusGenerationView view = service.generateFromPerformance(
                generateCommand(Map.of("A", new BigDecimal("3"))));

        assertEquals(1, view.getCreatedCount());
        assertEquals(0, view.getCreated().get(0).getAmount().compareTo(new BigDecimal("30000.00")));
    }

    @Test
    @DisplayName("绩效周期未汇总结果拒绝生成年终奖")
    void shouldRejectGenerationWithoutResults() {
        when(performanceRepository.findById(5L)).thenReturn(Optional.of(cycle()));
        when(performanceRepository.listResults(5L)).thenReturn(List.of());

        BizException exception = assertThrows(BizException.class,
                () -> service.generateFromPerformance(generateCommand(null)));

        assertEquals(ErpErrorCode.HR_INVALID, exception.getCode());
        verify(annualBonusRepository, never()).insert(any());
    }

    @Test
    @DisplayName("绩效周期不存在按 404 处理")
    void shouldRejectGenerationOfMissingCycle() {
        when(performanceRepository.findById(5L)).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.PERFORMANCE_CYCLE_NOT_FOUND, assertThrows(BizException.class,
                () -> service.generateFromPerformance(generateCommand(null))).getCode());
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
     * 构造按绩效生成年终奖命令。
     *
     * @param coefficients 等级系数
     * @return 命令
     */
    private BonusFromPerformanceCommand generateCommand(Map<String, BigDecimal> coefficients) {
        BonusFromPerformanceCommand command = new BonusFromPerformanceCommand();
        command.setCycleId(5L);
        command.setBonusYear(2026);
        command.setBaseAmount(new BigDecimal("10000"));
        command.setGradeCoefficients(coefficients);
        return command;
    }

    /**
     * 构造员工。
     *
     * @return 员工
     */
    private Employee employee() {
        Employee employee = new Employee();
        employee.setEmployeeNo("E001");
        employee.setName("张三");
        return employee;
    }

    /**
     * 构造已计税年终奖。
     *
     * @return 年终奖
     */
    private AnnualBonus bonus() {
        AnnualBonus bonus = AnnualBonus.create("E001", "张三", 2026, new BigDecimal("120000"), null);
        bonus.setId(1L);
        bonus.setBonusNo("AB-2026-0001");
        return bonus;
    }

    /**
     * 构造建档命令。
     *
     * @param employeeNo 员工编号
     * @param year       奖金年度
     * @param amount     奖金金额
     * @return 命令
     */
    private AnnualBonusCreateCommand command(String employeeNo, int year, String amount) {
        AnnualBonusCreateCommand command = new AnnualBonusCreateCommand();
        command.setEmployeeNo(employeeNo);
        command.setBonusYear(year);
        command.setAmount(new BigDecimal(amount));
        return command;
    }
}
