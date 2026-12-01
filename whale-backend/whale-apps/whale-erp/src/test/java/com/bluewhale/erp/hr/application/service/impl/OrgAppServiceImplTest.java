package com.bluewhale.erp.hr.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.hr.application.command.OrgStatusCommand;
import com.bluewhale.erp.hr.application.command.OrgUnitSaveCommand;
import com.bluewhale.erp.hr.application.view.OrgHistoryView;
import com.bluewhale.erp.hr.application.view.OrgUnitView;
import com.bluewhale.erp.hr.domain.model.Employee;
import com.bluewhale.erp.hr.domain.model.HrQuery;
import com.bluewhale.erp.hr.domain.model.HrStatus;
import com.bluewhale.erp.hr.domain.model.OrgHistory;
import com.bluewhale.erp.hr.domain.model.OrgUnit;
import com.bluewhale.erp.hr.domain.repository.EmployeeRepository;
import com.bluewhale.erp.hr.domain.repository.HrOrgHistoryRepository;
import com.bluewhale.erp.hr.domain.repository.HrOrgRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link OrgAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class OrgAppServiceImplTest {

    private final HrOrgRepository orgRepository = mock(HrOrgRepository.class);

    private final HrOrgHistoryRepository orgHistoryRepository = mock(HrOrgHistoryRepository.class);

    private final EmployeeRepository employeeRepository = mock(EmployeeRepository.class);

    private final OrgAppServiceImpl service = new OrgAppServiceImpl(
            orgRepository, orgHistoryRepository, employeeRepository);

    @Test
    @DisplayName("新增顶级组织默认启用")
    void shouldCreateTopOrg() {
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.empty());

        OrgUnitView view = service.create(command("ORG-01", "总部", null));

        assertEquals(HrStatus.ORG_ENABLED, view.getStatus());
        verify(orgRepository).insert(any(OrgUnit.class));
        verify(orgHistoryRepository).append(any(OrgHistory.class));
    }

    @Test
    @DisplayName("组织编码重复拒绝")
    void shouldRejectDuplicateCode() {
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(org()));

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("ORG-01", "总部", null)));

        assertEquals(ErpErrorCode.ORG_CODE_CONFLICT, exception.getCode());
    }

    @Test
    @DisplayName("上级组织不存在拒绝")
    void shouldRejectMissingParent() {
        when(orgRepository.findByCode("ORG-02")).thenReturn(Optional.empty());
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("ORG-02", "分部", "ORG-01")));

        assertEquals(ErpErrorCode.ORG_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("上级组织停用拒绝")
    void shouldRejectDisabledParent() {
        when(orgRepository.findByCode("ORG-02")).thenReturn(Optional.empty());
        OrgUnit parent = org();
        parent.setStatus(HrStatus.ORG_DISABLED);
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(parent));

        BizException exception = assertThrows(BizException.class,
                () -> service.create(command("ORG-02", "分部", "ORG-01")));

        assertEquals(ErpErrorCode.HR_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("编辑组织")
    void shouldUpdateOrg() {
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(org()));

        OrgUnitView view = service.update("ORG-01", command("ORG-01", "集团总部", null));

        assertEquals("集团总部", view.getName());
        verify(orgRepository).update(any(OrgUnit.class));
        verify(orgHistoryRepository).append(any(OrgHistory.class));
    }

    @Test
    @DisplayName("编辑不存在的组织按 404 处理")
    void shouldRejectMissingOrg() {
        when(orgRepository.findByCode("ORG-09")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.update("ORG-09", command("ORG-09", "分部", null)));

        assertEquals(ErpErrorCode.ORG_NOT_FOUND, exception.getCode());
    }

    @Test
    @DisplayName("上级组织不能设为自身下级")
    void shouldRejectDescendantParent() {
        OrgUnit root = org();
        OrgUnit child = org(2L, "ORG-02", "ORG-01");
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(root));
        when(orgRepository.findByCode("ORG-02")).thenReturn(Optional.of(child));
        when(orgRepository.list(any())).thenReturn(List.of(root, child));

        BizException exception = assertThrows(BizException.class,
                () -> service.update("ORG-01", command("ORG-01", "总部", "ORG-02")));

        assertEquals(ErpErrorCode.HR_INVALID, exception.getCode());
        verify(orgRepository, never()).update(any(OrgUnit.class));
    }

    @Test
    @DisplayName("停用组织级联停用全部下级")
    void shouldCascadeDisableSubtree() {
        OrgUnit root = org();
        OrgUnit child = org(2L, "ORG-02", "ORG-01");
        OrgUnit grandchild = org(3L, "ORG-03", "ORG-02");
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(root));
        when(orgRepository.list(any())).thenReturn(List.of(root, child, grandchild));
        when(employeeRepository.listActive()).thenReturn(List.of());

        List<OrgUnitView> views = service.changeStatus("ORG-01", status(HrStatus.ORG_DISABLED));

        assertEquals(3, views.size());
        assertEquals(HrStatus.ORG_DISABLED, root.getStatus());
        assertEquals(HrStatus.ORG_DISABLED, child.getStatus());
        assertEquals(HrStatus.ORG_DISABLED, grandchild.getStatus());
        verify(orgRepository, times(3)).update(any(OrgUnit.class));
        verify(orgHistoryRepository, times(3)).append(any(OrgHistory.class));
    }

    @Test
    @DisplayName("子树存在在职员工拒绝停用")
    void shouldRejectDisableWhenSubtreeHasActiveEmployee() {
        OrgUnit root = org();
        OrgUnit child = org(2L, "ORG-02", "ORG-01");
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(root));
        when(orgRepository.list(any())).thenReturn(List.of(root, child));
        Employee employee = new Employee();
        employee.setEmployeeNo("E001");
        employee.setOrgCode("ORG-02");
        when(employeeRepository.listActive()).thenReturn(List.of(employee));

        BizException exception = assertThrows(BizException.class,
                () -> service.changeStatus("ORG-01", status(HrStatus.ORG_DISABLED)));

        assertEquals(ErpErrorCode.HR_STATE_CONFLICT, exception.getCode());
        verify(orgRepository, never()).update(any(OrgUnit.class));
    }

    @Test
    @DisplayName("启用组织要求上级已启用")
    void shouldRejectEnableWhenParentDisabled() {
        OrgUnit child = org(2L, "ORG-02", "ORG-01");
        child.setStatus(HrStatus.ORG_DISABLED);
        OrgUnit parent = org();
        parent.setStatus(HrStatus.ORG_DISABLED);
        when(orgRepository.findByCode("ORG-02")).thenReturn(Optional.of(child));
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(parent));

        BizException exception = assertThrows(BizException.class,
                () -> service.changeStatus("ORG-02", status(HrStatus.ORG_ENABLED)));

        assertEquals(ErpErrorCode.HR_INVALID, exception.getCode());
        verify(orgRepository, never()).update(any(OrgUnit.class));
    }

    @Test
    @DisplayName("启用仅恢复当前组织")
    void shouldEnableSingleOrg() {
        OrgUnit child = org(2L, "ORG-02", "ORG-01");
        child.setStatus(HrStatus.ORG_DISABLED);
        when(orgRepository.findByCode("ORG-02")).thenReturn(Optional.of(child));
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(org()));

        List<OrgUnitView> views = service.changeStatus("ORG-02", status(HrStatus.ORG_ENABLED));

        assertEquals(1, views.size());
        assertEquals(HrStatus.ORG_ENABLED, child.getStatus());
        verify(orgRepository, times(1)).update(any(OrgUnit.class));
        verify(orgHistoryRepository, times(1)).append(any(OrgHistory.class));
    }

    @Test
    @DisplayName("非法组织状态拒绝")
    void shouldRejectIllegalStatus() {
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(org()));

        BizException exception = assertThrows(BizException.class,
                () -> service.changeStatus("ORG-01", status("BOGUS")));

        assertEquals(ErpErrorCode.HR_INVALID, exception.getCode());
        verify(orgRepository, never()).update(any(OrgUnit.class));
    }

    @Test
    @DisplayName("组织列表返回视图")
    void shouldListOrgs() {
        when(orgRepository.list(any())).thenReturn(List.of(org()));

        List<OrgUnitView> views = service.list(new HrQuery());

        assertEquals(1, views.size());
        assertEquals("ORG-01", views.get(0).getCode());
    }

    @Test
    @DisplayName("组织历史版本按变更时间返回")
    void shouldListHistory() {
        when(orgRepository.findByCode("ORG-01")).thenReturn(Optional.of(org()));
        OrgHistory history = OrgHistory.snapshot(org(), HrStatus.ORG_CHANGE_UPDATE, LocalDateTime.now());
        when(orgHistoryRepository.listByOrg("ORG-01")).thenReturn(List.of(history));

        List<OrgHistoryView> views = service.history("ORG-01");

        assertEquals(1, views.size());
        assertEquals(HrStatus.ORG_CHANGE_UPDATE, views.get(0).getChangeType());
    }

    @Test
    @DisplayName("查询不存在组织的历史版本按 404 处理")
    void shouldRejectHistoryOfMissingOrg() {
        when(orgRepository.findByCode("ORG-09")).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.ORG_NOT_FOUND, assertThrows(BizException.class,
                () -> service.history("ORG-09")).getCode());
    }

    /**
     * 构造组织保存命令。
     *
     * @param code 编码
     * @param name 名称
     * @param parentCode 上级编码
     * @return 命令
     */
    private OrgUnitSaveCommand command(String code, String name, String parentCode) {
        OrgUnitSaveCommand command = new OrgUnitSaveCommand();
        command.setCode(code);
        command.setName(name);
        command.setParentCode(parentCode);
        command.setManager("李四");
        return command;
    }

    /**
     * 构造启停命令。
     *
     * @param status 目标状态
     * @return 命令
     */
    private OrgStatusCommand status(String status) {
        OrgStatusCommand command = new OrgStatusCommand();
        command.setStatus(status);
        return command;
    }

    /**
     * 构造组织。
     *
     * @return 组织
     */
    private OrgUnit org() {
        return org(1L, "ORG-01", null);
    }

    /**
     * 构造组织。
     *
     * @param id 主键
     * @param code 编码
     * @param parentCode 上级编码
     * @return 组织
     */
    private OrgUnit org(Long id, String code, String parentCode) {
        OrgUnit org = new OrgUnit();
        org.setId(id);
        org.setCode(code);
        org.setName("组织" + code);
        org.setParentCode(parentCode);
        org.setStatus(HrStatus.ORG_ENABLED);
        return org;
    }
}
