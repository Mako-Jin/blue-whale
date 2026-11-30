package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.AutoVoucherCommand;
import com.bluewhale.erp.finance.application.service.AutoVoucherAppService;
import com.bluewhale.erp.hr.application.command.AnnualBonusCreateCommand;
import com.bluewhale.erp.hr.application.view.AnnualBonusView;
import com.bluewhale.erp.hr.domain.model.AnnualBonus;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.repository.AnnualBonusRepository;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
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

    private final AnnualBonusAppServiceImpl service = new AnnualBonusAppServiceImpl(
            annualBonusRepository, employeeRepository, autoVoucherAppService);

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
