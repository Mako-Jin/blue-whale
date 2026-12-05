package com.bluewhale.auth.application.rolegroup;

import com.bluewhale.auth.application.model.DefaultRoleGroupKeys;
import com.bluewhale.auth.application.port.TenantConfigRepository;
import com.bluewhale.auth.application.service.DefaultRoleGroupResolver;
import com.bluewhale.auth.domain.aggregate.RoleAggregate;
import com.bluewhale.auth.domain.aggregate.RoleGroupAggregate;
import com.bluewhale.auth.domain.model.vo.RoleCode;
import com.bluewhale.auth.domain.repository.RoleGroupRepository;
import com.bluewhale.auth.domain.repository.RoleRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 默认角色组解析器单元测试：单值兼容、多组合并去重、停用跳过与三员过滤。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class DefaultRoleGroupResolverTest {

    private static final long TENANT_ID = 2L;
    private static final long GROUP_A = 10L;
    private static final long GROUP_B = 11L;

    @Mock
    private TenantConfigRepository tenantConfigRepository;

    @Mock
    private RoleGroupRepository roleGroupRepository;

    @Mock
    private RoleRepository roleRepository;

    @InjectMocks
    private DefaultRoleGroupResolver resolver;

    @Test
    @DisplayName("resolveRoleIds：未配置时返回空")
    void blankConfigReturnsEmpty() {
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(DefaultRoleGroupKeys.REGISTER)))
                .thenReturn(Map.of());

        assertTrue(resolver.resolveRoleIds(TENANT_ID, DefaultRoleGroupKeys.REGISTER).isEmpty());
        verify(roleGroupRepository, never()).findById(anyLong(), anyLong());
    }

    @Test
    @DisplayName("resolveRoleIds：单值配置保持向后兼容")
    void singleGroupBackwardCompatible() {
        givenConfig("10");
        when(roleGroupRepository.findById(TENANT_ID, GROUP_A)).thenReturn(Optional.of(group(GROUP_A, 1)));
        when(roleGroupRepository.listRoleIds(TENANT_ID, GROUP_A)).thenReturn(List.of(5L));
        when(roleRepository.listEnabledByIds(List.of(5L))).thenReturn(List.of(role(5L, TENANT_ID, false)));

        assertEquals(List.of(5L), resolver.resolveRoleIds(TENANT_ID, DefaultRoleGroupKeys.REGISTER));
    }

    @Test
    @DisplayName("resolveRoleIds：多个组按顺序合并并去重")
    void multipleGroupsMergedAndDeduplicated() {
        givenConfig("10,11");
        when(roleGroupRepository.findById(TENANT_ID, GROUP_A)).thenReturn(Optional.of(group(GROUP_A, 1)));
        when(roleGroupRepository.findById(TENANT_ID, GROUP_B)).thenReturn(Optional.of(group(GROUP_B, 1)));
        when(roleGroupRepository.listRoleIds(TENANT_ID, GROUP_A)).thenReturn(List.of(5L));
        when(roleGroupRepository.listRoleIds(TENANT_ID, GROUP_B)).thenReturn(List.of(5L, 6L));
        when(roleRepository.listEnabledByIds(List.of(5L, 6L)))
                .thenReturn(List.of(role(5L, TENANT_ID, false), role(6L, TENANT_ID, false)));

        assertEquals(List.of(5L, 6L), resolver.resolveRoleIds(TENANT_ID, DefaultRoleGroupKeys.REGISTER));
    }

    @Test
    @DisplayName("resolveRoleIds：停用或不存在组跳过，非法项忽略")
    void disabledOrMissingGroupSkipped() {
        givenConfig("abc,0,-1,10");
        when(roleGroupRepository.findById(TENANT_ID, GROUP_A)).thenReturn(Optional.of(group(GROUP_A, 0)));

        assertTrue(resolver.resolveRoleIds(TENANT_ID, DefaultRoleGroupKeys.REGISTER).isEmpty());
        verify(roleRepository, never()).listEnabledByIds(anyList());
    }

    @Test
    @DisplayName("resolveRoleIds：三员角色与其他租户角色过滤")
    void threeAdminAndOtherTenantRolesFiltered() {
        givenConfig("10");
        when(roleGroupRepository.findById(TENANT_ID, GROUP_A)).thenReturn(Optional.of(group(GROUP_A, 1)));
        when(roleGroupRepository.listRoleIds(TENANT_ID, GROUP_A)).thenReturn(List.of(5L, 6L, 7L));
        when(roleRepository.listEnabledByIds(List.of(5L, 6L, 7L))).thenReturn(List.of(
                role(5L, TENANT_ID, false),
                role(6L, TENANT_ID, true),
                role(7L, 999L, false)));

        assertEquals(List.of(5L), resolver.resolveRoleIds(TENANT_ID, DefaultRoleGroupKeys.REGISTER));
    }

    private void givenConfig(String value) {
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(DefaultRoleGroupKeys.REGISTER)))
                .thenReturn(Map.of(DefaultRoleGroupKeys.REGISTER, value));
    }

    private RoleGroupAggregate group(Long id, int status) {
        LocalDateTime now = LocalDateTime.now();
        return RoleGroupAggregate.reconstitute(id, TENANT_ID, "G" + id, "组" + id, null, 0, status, now, now);
    }

    private RoleAggregate role(Long id, Long tenantId, boolean threeAdmin) {
        LocalDateTime now = LocalDateTime.now();
        String code = threeAdmin ? "audit_admin" : "role_member";
        String category = threeAdmin ? "SYSTEM" : "GENERAL";
        return RoleAggregate.reconstituteWithHierarchy(id, tenantId, RoleCode.of(code), "角色" + id,
                null, 0, 1, 0L, 1, "NONE", category, now, now);
    }
}
