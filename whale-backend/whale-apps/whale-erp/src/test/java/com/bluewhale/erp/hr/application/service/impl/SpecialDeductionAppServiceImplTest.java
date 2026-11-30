package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.SpecialDeductionCreateCommand;
import com.bluewhale.erp.hr.application.command.SpecialDeductionStatusCommand;
import com.bluewhale.erp.hr.application.view.SpecialDeductionView;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.SpecialDeduction;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.SpecialDeductionRepository;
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
 * {@link SpecialDeductionAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class SpecialDeductionAppServiceImplTest {

    private final SpecialDeductionRepository specialDeductionRepository =
            mock(SpecialDeductionRepository.class);

    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);

    private final SpecialDeductionAppServiceImpl service =
            new SpecialDeductionAppServiceImpl(specialDeductionRepository, employeeRepository);

    @Test
    @DisplayName("建档扣除配置并回写主键")
    void shouldCreate() {
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(new Employee()));
        when(specialDeductionRepository.findByEmployeeAndType("E001", "CHILDREN_EDUCATION"))
                .thenReturn(Optional.empty());

        SpecialDeductionView view = service.create(command("E001", "CHILDREN_EDUCATION", "1000"));

        assertEquals("E001", view.getEmployeeNo());
        assertEquals(HrStatus.DEDUCTION_ENABLED, view.getStatus());
        assertEquals(0, view.getMonthlyAmount().compareTo(new BigDecimal("1000")));
        verify(specialDeductionRepository).insert(any(SpecialDeduction.class));
    }

    @Test
    @DisplayName("员工不存在拒绝建档")
    void shouldRejectMissingEmployee() {
        when(employeeRepository.findByEmployeeNo("E404")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("E404", "CHILDREN_EDUCATION", "1000")));

        assertEquals(ErpErrorCode.EMPLOYEE_NOT_FOUND, exception.getCode());
        verify(specialDeductionRepository, never()).insert(any());
    }

    @Test
    @DisplayName("同一员工同一扣除类型重复建档拒绝")
    void shouldRejectDuplicate() {
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(new Employee()));
        when(specialDeductionRepository.findByEmployeeAndType("E001", "CHILDREN_EDUCATION"))
                .thenReturn(Optional.of(new SpecialDeduction()));

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("E001", "CHILDREN_EDUCATION", "1000")));

        assertEquals(ErpErrorCode.DEDUCTION_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("切换启停状态")
    void shouldChangeStatus() {
        SpecialDeduction deduction = SpecialDeduction.create("E001", "CHILDREN_EDUCATION",
                new BigDecimal("1000"), null);
        when(specialDeductionRepository.findById(1L)).thenReturn(Optional.of(deduction));

        SpecialDeductionView view = service.changeStatus(1L, statusCommand(HrStatus.DEDUCTION_DISABLED));

        assertEquals(HrStatus.DEDUCTION_DISABLED, view.getStatus());
        verify(specialDeductionRepository).update(deduction);
    }

    @Test
    @DisplayName("扣除配置不存在按 404 处理")
    void shouldRejectMissingDeduction() {
        when(specialDeductionRepository.findById(1L)).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.changeStatus(1L, statusCommand(HrStatus.DEDUCTION_ENABLED)));

        assertEquals(ErpErrorCode.DEDUCTION_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("扣除配置按条件分页")
    void shouldPage() {
        HrQuery query = new HrQuery();
        SpecialDeduction deduction = SpecialDeduction.create("E001", "HOUSING_RENT",
                new BigDecimal("1500"), null);
        when(specialDeductionRepository.page(query)).thenReturn(List.of(deduction));
        when(specialDeductionRepository.count(query)).thenReturn(1L);

        PageResult<SpecialDeductionView> page = service.page(query);

        assertEquals(1, page.getRecords().size());
        assertEquals(1L, page.getTotal());
    }

    /**
     * 构造建档命令。
     *
     * @param employeeNo 员工编号
     * @param type       扣除类型
     * @param amount     月扣除金额
     * @return 命令
     */
    private SpecialDeductionCreateCommand command(String employeeNo, String type, String amount) {
        SpecialDeductionCreateCommand command = new SpecialDeductionCreateCommand();
        command.setEmployeeNo(employeeNo);
        command.setDeductionType(type);
        command.setMonthlyAmount(new BigDecimal(amount));
        return command;
    }

    /**
     * 构造状态命令。
     *
     * @param status 目标状态
     * @return 命令
     */
    private SpecialDeductionStatusCommand statusCommand(String status) {
        SpecialDeductionStatusCommand command = new SpecialDeductionStatusCommand();
        command.setStatus(status);
        return command;
    }
}
