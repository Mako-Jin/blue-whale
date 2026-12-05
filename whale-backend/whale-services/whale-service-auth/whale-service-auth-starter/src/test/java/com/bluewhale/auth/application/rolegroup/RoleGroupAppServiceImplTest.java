package com.bluewhale.auth.application.rolegroup;

import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.application.model.DefaultRoleGroupKeys;
import com.bluewhale.auth.application.model.command.CreateRoleGroupCommand;
import com.bluewhale.auth.application.model.command.UpdateRoleGroupCommand;
import com.bluewhale.auth.application.model.vo.RoleGroupVO;
import com.bluewhale.auth.application.port.TenantConfigRepository;
import com.bluewhale.auth.application.service.impl.RoleGroupAppServiceImpl;
import com.bluewhale.auth.domain.aggregate.RoleAggregate;
import com.bluewhale.auth.domain.aggregate.RoleGroupAggregate;
import com.bluewhale.auth.domain.event.AuthDomainEvent.ChangeType;
import com.bluewhale.auth.domain.event.RoleGroupDomainEvent;
import com.bluewhale.auth.domain.model.vo.RoleCode;
import com.bluewhale.auth.domain.repository.RoleGroupRepository;
import com.bluewhale.auth.domain.repository.RoleRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.domain.event.DomainEvent;
import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 角色组应用服务单元测试：编码唯一、删除保护、三员禁入与成员覆盖。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class RoleGroupAppServiceImplTest {

    private static final long TENANT_ID = 2L;
    private static final long GROUP_ID = 10L;

    @Mock
    private RoleGroupRepository roleGroupRepository;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private TenantConfigRepository tenantConfigRepository;

    @Mock
    private DomainEventPublisher domainEventPublisher;

    @InjectMocks
    private RoleGroupAppServiceImpl service;

    @BeforeEach
    void bindTenant() {
        TenantContext.set(TENANT_ID);
    }

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("create：角色组编码重复时拒绝")
    void createRejectsDuplicateCode() {
        when(roleGroupRepository.existsByCode(TENANT_ID, "G1")).thenReturn(true);

        assertThrows(BizException.class, () -> service.create(
                new CreateRoleGroupCommand("G1", "组1", null, 0, 1)));
        verify(domainEventPublisher, never()).publish(any(DomainEvent.class));
    }

    @Test
    @DisplayName("create：编码唯一时保存并返回角色数 0")
    void createSavesGroup() {
        when(roleGroupRepository.existsByCode(TENANT_ID, "G1")).thenReturn(false);
        when(roleGroupRepository.save(any(RoleGroupAggregate.class))).thenReturn(group());

        RoleGroupVO result = service.create(new CreateRoleGroupCommand("G1", "组1", null, 0, 1));

        assertEquals(String.valueOf(GROUP_ID), result.id());
        assertEquals("G1", result.groupCode());
        assertEquals(0L, result.roleCount());
        assertEquals(ChangeType.CREATED, captureEvent().changeType());
    }

    @Test
    @DisplayName("update：状态变更发布 STATUS_CHANGED 事件")
    void updatePublishesStatusChangedEvent() {
        when(roleGroupRepository.findById(TENANT_ID, GROUP_ID)).thenReturn(Optional.of(group()));
        when(roleGroupRepository.save(any(RoleGroupAggregate.class))).thenReturn(group());
        when(roleGroupRepository.countRoles(TENANT_ID, GROUP_ID)).thenReturn(0L);

        service.update(GROUP_ID, new UpdateRoleGroupCommand("组1", null, null, 0));

        assertEquals(ChangeType.STATUS_CHANGED, captureEvent().changeType());
    }

    @Test
    @DisplayName("delete：删除成功后发布 DELETED 事件")
    void deletePublishesDeletedEvent() {
        when(roleGroupRepository.findById(TENANT_ID, GROUP_ID)).thenReturn(Optional.of(group()));
        when(roleGroupRepository.countRoles(TENANT_ID, GROUP_ID)).thenReturn(0L);
        when(tenantConfigRepository.findValues(TENANT_ID, DefaultRoleGroupKeys.ALL)).thenReturn(Map.of());

        service.delete(GROUP_ID);

        verify(roleGroupRepository).deleteById(TENANT_ID, GROUP_ID);
        assertEquals(ChangeType.DELETED, captureEvent().changeType());
    }

    @Test
    @DisplayName("delete：组内仍有角色时拒绝")
    void deleteRejectsWhenRolesExist() {
        when(roleGroupRepository.findById(TENANT_ID, GROUP_ID)).thenReturn(Optional.of(group()));
        when(roleGroupRepository.countRoles(TENANT_ID, GROUP_ID)).thenReturn(2L);

        assertThrows(BizException.class, () -> service.delete(GROUP_ID));
        verify(roleGroupRepository, never()).deleteById(anyLong(), anyLong());
    }

    @Test
    @DisplayName("delete：被默认角色配置引用时拒绝")
    void deleteRejectsWhenReferencedByDefault() {
        when(roleGroupRepository.findById(TENANT_ID, GROUP_ID)).thenReturn(Optional.of(group()));
        when(roleGroupRepository.countRoles(TENANT_ID, GROUP_ID)).thenReturn(0L);
        when(tenantConfigRepository.findValues(TENANT_ID, DefaultRoleGroupKeys.ALL))
                .thenReturn(Map.of(DefaultRoleGroupKeys.REGISTER, String.valueOf(GROUP_ID)));

        assertThrows(BizException.class, () -> service.delete(GROUP_ID));
        verify(roleGroupRepository, never()).deleteById(anyLong(), anyLong());
        verify(domainEventPublisher, never()).publish(any(DomainEvent.class));
    }

    @Test
    @DisplayName("delete：多组默认配置中任一组引用时拒绝")
    void deleteRejectsWhenReferencedInMultiGroupConfig() {
        when(roleGroupRepository.findById(TENANT_ID, GROUP_ID)).thenReturn(Optional.of(group()));
        when(roleGroupRepository.countRoles(TENANT_ID, GROUP_ID)).thenReturn(0L);
        when(tenantConfigRepository.findValues(TENANT_ID, DefaultRoleGroupKeys.ALL))
                .thenReturn(Map.of(DefaultRoleGroupKeys.REGISTER, "11," + GROUP_ID));

        assertThrows(BizException.class, () -> service.delete(GROUP_ID));
        verify(roleGroupRepository, never()).deleteById(anyLong(), anyLong());
    }

    @Test
    @DisplayName("assignRoles：三员角色不允许加入角色组")
    void assignRolesRejectsThreeAdmin() {
        when(roleGroupRepository.findById(TENANT_ID, GROUP_ID)).thenReturn(Optional.of(group()));
        when(roleRepository.countByIds(List.of(5L))).thenReturn(1L);
        when(roleRepository.listEnabledByIds(List.of(5L))).thenReturn(List.of(threeAdminRole()));

        assertThrows(BizException.class, () -> service.assignRoles(GROUP_ID, List.of(5L)));
        verify(roleGroupRepository, never()).replaceRoles(anyLong(), anyLong(), any());
        verify(domainEventPublisher, never()).publish(any(DomainEvent.class));
    }

    @Test
    @DisplayName("assignRoles：校验通过后全量覆盖组内角色")
    void assignRolesReplacesMembers() {
        when(roleGroupRepository.findById(TENANT_ID, GROUP_ID)).thenReturn(Optional.of(group()));
        when(roleRepository.countByIds(List.of(5L, 6L))).thenReturn(2L);
        when(roleRepository.listEnabledByIds(List.of(5L, 6L)))
                .thenReturn(List.of(normalRole(5L), normalRole(6L)));

        service.assignRoles(GROUP_ID, List.of(5L, 6L));

        verify(roleGroupRepository).replaceRoles(TENANT_ID, GROUP_ID, List.of(5L, 6L));
        assertEquals(ChangeType.GROUP_ROLES_ASSIGNED, captureEvent().changeType());
    }

    /**
     * 捕获唯一一次领域事件发布并断言为角色组事件
     *
     * @return 角色组领域事件
     */
    private RoleGroupDomainEvent captureEvent() {
        ArgumentCaptor<DomainEvent> captor = ArgumentCaptor.forClass(DomainEvent.class);
        verify(domainEventPublisher).publish(captor.capture());
        return (RoleGroupDomainEvent) captor.getValue();
    }

    private RoleGroupAggregate group() {
        LocalDateTime now = LocalDateTime.now();
        return RoleGroupAggregate.reconstitute(GROUP_ID, TENANT_ID, "G1", "组1", null, 0, 1, now, now);
    }

    private RoleAggregate normalRole(Long id) {
        LocalDateTime now = LocalDateTime.now();
        return RoleAggregate.reconstituteWithHierarchy(id, TENANT_ID, RoleCode.of("role_member"), "成员",
                null, 0, 1, 0L, 1, "NONE", "GENERAL", now, now);
    }

    private RoleAggregate threeAdminRole() {
        LocalDateTime now = LocalDateTime.now();
        return RoleAggregate.reconstituteWithHierarchy(5L, TENANT_ID, RoleCode.of("audit_admin"), "安全审计员",
                null, 0, 1, 0L, 1, "NONE", "SYSTEM", now, now);
    }
}
