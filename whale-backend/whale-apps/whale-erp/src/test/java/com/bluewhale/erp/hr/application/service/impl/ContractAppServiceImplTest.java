package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.ContractCreateCommand;
import com.bluewhale.erp.hr.application.command.ContractRenewCommand;
import com.bluewhale.erp.hr.application.command.ContractTerminateCommand;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.LaborContract;
import com.bluewhale.erp.hr.domain.repository.ContractRepository;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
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
 * {@link ContractAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class ContractAppServiceImplTest {

    private final ContractRepository contractRepository = mock(ContractRepository.class);

    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);

    private final ContractAppServiceImpl service =
            new ContractAppServiceImpl(contractRepository, employeeRepository);

    @Test
    @DisplayName("合同录入：合同编号未占用时写入并落员工姓名快照")
    void shouldInsertContract() {
        when(contractRepository.findByContractNo("HT-2026001")).thenReturn(Optional.empty());
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.of(employee()));

        var view = service.createContract(command("HT-2026001"));

        assertEquals("HT-2026001", view.getContractNo());
        assertEquals("E001", view.getEmployeeNo());
        assertEquals("张三", view.getEmployeeName());
        assertEquals(HrStatus.CONTRACT_ACTIVE, view.getStatus());
        verify(contractRepository).insert(any(LaborContract.class));
    }

    @Test
    @DisplayName("合同录入：合同编号重复时拒绝")
    void shouldRejectDuplicateContractNo() {
        when(contractRepository.findByContractNo("HT-2026001")).thenReturn(Optional.of(contract()));

        assertEquals(ErpErrorCode.HR_CONTRACT_NO_CONFLICT, assertThrows(BizException.class,
                () -> service.createContract(command("HT-2026001"))).getCode());
        verify(contractRepository, never()).insert(any());
    }

    @Test
    @DisplayName("合同录入：员工不存在时拒绝")
    void shouldRejectMissingEmployee() {
        when(contractRepository.findByContractNo("HT-2026001")).thenReturn(Optional.empty());
        when(employeeRepository.findByEmployeeNo("E001")).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.EMPLOYEE_NOT_FOUND, assertThrows(BizException.class,
                () -> service.createContract(command("HT-2026001"))).getCode());
        verify(contractRepository, never()).insert(any());
    }

    @Test
    @DisplayName("续签：存在则更新结束日期")
    void shouldRenewContract() {
        LaborContract contract = contract();
        when(contractRepository.findById(1L)).thenReturn(Optional.of(contract));

        var view = service.renewContract(1L, renewCommand(LocalDate.of(2028, 12, 31)));

        assertEquals(LocalDate.of(2028, 12, 31), view.getEndDate());
        verify(contractRepository).update(contract);
    }

    @Test
    @DisplayName("续签：合同不存在时拒绝")
    void shouldRejectRenewMissingContract() {
        when(contractRepository.findById(9L)).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.HR_CONTRACT_NOT_FOUND, assertThrows(BizException.class,
                () -> service.renewContract(9L, renewCommand(LocalDate.of(2028, 12, 31)))).getCode());
    }

    @Test
    @DisplayName("终止：存在则流转为已终止")
    void shouldTerminateContract() {
        LaborContract contract = contract();
        when(contractRepository.findById(1L)).thenReturn(Optional.of(contract));

        var view = service.terminateContract(1L, terminateCommand());

        assertEquals(HrStatus.CONTRACT_TERMINATED, view.getStatus());
        assertEquals(LocalDate.of(2026, 6, 30), view.getTerminatedDate());
        assertEquals("协商解除", view.getTerminationReason());
        verify(contractRepository).update(contract);
    }

    @Test
    @DisplayName("到期提醒：天数非法时拒绝")
    void shouldRejectInvalidExpiringDays() {
        assertEquals(ErpErrorCode.HR_INVALID, assertThrows(BizException.class,
                () -> service.listExpiring(0)).getCode());
    }

    @Test
    @DisplayName("到期提醒：返回区间内生效合同")
    void shouldListExpiringContracts() {
        when(contractRepository.listExpiring(any(LocalDate.class), any(LocalDate.class)))
                .thenReturn(List.of(contract()));

        assertEquals(1, service.listExpiring(30).size());
    }

    /**
     * 构造合同录入命令。
     *
     * @param contractNo 合同编号
     * @return 命令
     */
    private ContractCreateCommand command(String contractNo) {
        ContractCreateCommand command = new ContractCreateCommand();
        command.setContractNo(contractNo);
        command.setEmployeeNo("E001");
        command.setContractType(HrStatus.CONTRACT_FIXED);
        command.setStartDate(LocalDate.of(2026, 1, 1));
        command.setEndDate(LocalDate.of(2026, 12, 31));
        command.setSignDate(LocalDate.of(2025, 12, 20));
        return command;
    }

    /**
     * 构造续签命令。
     *
     * @param endDate 新结束日期
     * @return 命令
     */
    private ContractRenewCommand renewCommand(LocalDate endDate) {
        ContractRenewCommand command = new ContractRenewCommand();
        command.setEndDate(endDate);
        return command;
    }

    /**
     * 构造终止命令。
     *
     * @return 命令
     */
    private ContractTerminateCommand terminateCommand() {
        ContractTerminateCommand command = new ContractTerminateCommand();
        command.setTerminatedDate(LocalDate.of(2026, 6, 30));
        command.setTerminationReason("协商解除");
        return command;
    }

    /**
     * 构造员工档案。
     *
     * @return 员工
     */
    private Employee employee() {
        Employee employee = new Employee();
        employee.setId(1L);
        employee.setEmployeeNo("E001");
        employee.setName("张三");
        employee.setStatus(HrStatus.EMPLOYEE_ACTIVE);
        return employee;
    }

    /**
     * 构造生效中的合同。
     *
     * @return 劳动合同
     */
    private LaborContract contract() {
        LaborContract contract = LaborContract.create("HT-2026001", "E001", "张三",
                HrStatus.CONTRACT_FIXED, LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31),
                LocalDate.of(2025, 12, 20), null, null);
        contract.setId(1L);
        return contract;
    }
}
