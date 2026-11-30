package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.HeadcountCreateCommand;
import com.bluewhale.erp.hr.application.command.HeadcountStatusCommand;
import com.bluewhale.erp.hr.application.command.HeadcountUpdateCommand;
import com.bluewhale.erp.hr.application.view.HeadcountView;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.Headcount;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.OrgUnit;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.HeadcountRepository;
import com.bluewhale.erp.hr.domain.repository.HrOrgRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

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
 * {@link HeadcountAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class HeadcountAppServiceImplTest {

    private final HeadcountRepository headcountRepository = mock(HeadcountRepository.class);

    private final HrOrgRepository orgRepository = mock(HrOrgRepository.class);

    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);

    private final HeadcountAppServiceImpl service = new HeadcountAppServiceImpl(
            headcountRepository, orgRepository, employeeRepository);

    @Test
    @DisplayName("建档编制：统计在职人数并计算空缺")
    void shouldCreateWithActualCount() {
        when(orgRepository.findByCode("HR")).thenReturn(Optional.of(org(HrStatus.ORG_ENABLED)));
        when(headcountRepository.findByOrgAndPosition("HR", "会计")).thenReturn(Optional.empty());
        when(employeeRepository.listActive()).thenReturn(List.of(employee("HR", "会计"), employee("HR", "会计")));

        HeadcountView view = service.create(createCommand("HR", "会计", 5));

        assertEquals(5, view.getPlannedCount());
        assertEquals(2, view.getActualCount());
        assertEquals(3, view.getVacancy());
        assertEquals(HrStatus.HEADCOUNT_ENABLED, view.getStatus());
        verify(headcountRepository).insert(any(Headcount.class));
    }

    @Test
    @DisplayName("组织不存在或已停用拒绝建档")
    void shouldRejectInvalidOrg() {
        when(orgRepository.findByCode("NONE")).thenReturn(Optional.empty());
        assertEquals(ErpErrorCode.ORG_NOT_FOUND, assertThrows(BizException.class,
                () -> service.create(createCommand("NONE", "会计", 5))).getCode());

        when(orgRepository.findByCode("HR")).thenReturn(Optional.of(org(HrStatus.ORG_DISABLED)));
        assertEquals(ErpErrorCode.HR_INVALID, assertThrows(BizException.class,
                () -> service.create(createCommand("HR", "会计", 5))).getCode());
        verify(headcountRepository, never()).insert(any());
    }

    @Test
    @DisplayName("同组织同岗位重复建档拒绝")
    void shouldRejectDuplicate() {
        when(orgRepository.findByCode("HR")).thenReturn(Optional.of(org(HrStatus.ORG_ENABLED)));
        when(headcountRepository.findByOrgAndPosition("HR", "会计"))
                .thenReturn(Optional.of(Headcount.create("HR", "会计", 5, null)));

        BizException exception = assertThrows(BizException.class,
                () -> service.create(createCommand("HR", "会计", 5)));

        assertEquals(ErpErrorCode.HEADCOUNT_CONFLICT, exception.getCode());
        verify(headcountRepository, never()).insert(any());
    }

    @Test
    @DisplayName("调整计划编制数并回填在职人数")
    void shouldUpdate() {
        Headcount headcount = Headcount.create("HR", "会计", 5, null);
        headcount.setId(1L);
        when(headcountRepository.findById(1L)).thenReturn(Optional.of(headcount));
        when(employeeRepository.listActive()).thenReturn(List.of(employee("HR", "会计")));

        HeadcountUpdateCommand command = new HeadcountUpdateCommand();
        command.setPlannedCount(8);
        command.setRemark("扩编");
        HeadcountView view = service.update(1L, command);

        assertEquals(8, view.getPlannedCount());
        assertEquals(1, view.getActualCount());
        assertEquals(7, view.getVacancy());
        verify(headcountRepository).update(headcount);
    }

    @Test
    @DisplayName("编制不存在按 404 处理")
    void shouldRejectMissingHeadcount() {
        when(headcountRepository.findById(1L)).thenReturn(Optional.empty());

        HeadcountUpdateCommand command = new HeadcountUpdateCommand();
        command.setPlannedCount(8);
        assertEquals(ErpErrorCode.HEADCOUNT_NOT_FOUND, assertThrows(BizException.class,
                () -> service.update(1L, command)).getCode());

        HeadcountStatusCommand statusCommand = new HeadcountStatusCommand();
        statusCommand.setStatus(HrStatus.HEADCOUNT_DISABLED);
        assertEquals(ErpErrorCode.HEADCOUNT_NOT_FOUND, assertThrows(BizException.class,
                () -> service.changeStatus(1L, statusCommand)).getCode());
    }

    @Test
    @DisplayName("切换编制启停状态")
    void shouldChangeStatus() {
        Headcount headcount = Headcount.create("HR", "会计", 5, null);
        headcount.setId(1L);
        when(headcountRepository.findById(1L)).thenReturn(Optional.of(headcount));

        HeadcountStatusCommand command = new HeadcountStatusCommand();
        command.setStatus(HrStatus.HEADCOUNT_DISABLED);
        HeadcountView view = service.changeStatus(1L, command);

        assertEquals(HrStatus.HEADCOUNT_DISABLED, view.getStatus());
        verify(headcountRepository).update(headcount);
    }

    @Test
    @DisplayName("分页按组织与岗位统计在职人数，超编空缺为负")
    void shouldPageWithActualCounts() {
        HrQuery query = new HrQuery();
        when(headcountRepository.page(query)).thenReturn(List.of(
                Headcount.create("HR", "会计", 2, null),
                Headcount.create("HR", "出纳", 3, null)));
        when(headcountRepository.count(query)).thenReturn(2L);
        when(employeeRepository.listActive()).thenReturn(List.of(
                employee("HR", "会计"), employee("HR", "会计"), employee("HR", "会计"),
                employee("HR", "出纳"), employee("OPS", "出纳")));

        PageResult<HeadcountView> page = service.page(query);

        assertEquals(2, page.getRecords().size());
        assertEquals(2L, page.getTotal());
        HeadcountView accountant = page.getRecords().get(0);
        assertEquals(3, accountant.getActualCount());
        assertEquals(-1, accountant.getVacancy());
        assertEquals(1, page.getRecords().get(1).getActualCount());
        assertEquals(2, page.getRecords().get(1).getVacancy());
    }

    /**
     * 构造组织。
     *
     * @param status 组织状态
     * @return 组织
     */
    private static OrgUnit org(String status) {
        OrgUnit org = new OrgUnit();
        org.setCode("HR");
        org.setName("人力资源部");
        org.setStatus(status);
        return org;
    }

    /**
     * 构造在职员工。
     *
     * @param orgCode  组织编码
     * @param position 岗位
     * @return 员工
     */
    private static Employee employee(String orgCode, String position) {
        Employee employee = new Employee();
        employee.setOrgCode(orgCode);
        employee.setPosition(position);
        employee.setStatus(HrStatus.EMPLOYEE_ACTIVE);
        return employee;
    }

    /**
     * 构造建档命令。
     *
     * @param orgCode      组织编码
     * @param position     岗位
     * @param plannedCount 计划编制数
     * @return 命令
     */
    private static HeadcountCreateCommand createCommand(String orgCode, String position, int plannedCount) {
        HeadcountCreateCommand command = new HeadcountCreateCommand();
        command.setOrgCode(orgCode);
        command.setPosition(position);
        command.setPlannedCount(plannedCount);
        return command;
    }
}
