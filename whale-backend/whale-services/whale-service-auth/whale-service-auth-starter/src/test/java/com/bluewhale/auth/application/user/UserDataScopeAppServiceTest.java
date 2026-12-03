package com.bluewhale.auth.application.user;

import com.bluewhale.auth.application.model.vo.UserDataScopeVO;
import com.bluewhale.auth.application.service.impl.UserDataScopeAppServiceImpl;
import com.bluewhale.auth.domain.aggregate.DeptAggregate;
import com.bluewhale.auth.domain.aggregate.UserAggregate;
import com.bluewhale.auth.domain.aggregate.UserPermissionAttributeAggregate;
import com.bluewhale.auth.domain.repository.DeptRepository;
import com.bluewhale.auth.domain.repository.RoleRepository;
import com.bluewhale.auth.domain.repository.UserPermissionRepository;
import com.bluewhale.auth.domain.repository.UserRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * {@link UserDataScopeAppServiceImpl} 单元测试：属性优先、角色降级、部门子树展开、非法属性与 404。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class UserDataScopeAppServiceTest {

    private static final long USER_ID = 7L;

    private static final long DEPT_ID = 100L;

    private static final long CHILD_DEPT_ID = 101L;

    private static final long GRAND_CHILD_DEPT_ID = 102L;

    private static final long OTHER_DEPT_ID = 200L;

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 1, 1, 9, 0, 0);

    @Mock
    private UserRepository userRepository;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private DeptRepository deptRepository;

    @Mock
    private UserPermissionRepository userPermissionRepository;

    @InjectMocks
    private UserDataScopeAppServiceImpl userDataScopeAppService;

    @Test
    @DisplayName("resolve：ABAC 属性 dataScope 优先于角色判定，多条取最宽")
    void shouldPreferWidestAttributeOverRole() {
        mockUser(DEPT_ID);
        when(roleRepository.listRoleCodesByUserId(USER_ID)).thenReturn(List.of("crm_sales"));
        when(userPermissionRepository.listByUserId(USER_ID)).thenReturn(List.of(
                attr("DEPT"), attr("ALL")));
        when(deptRepository.findAll()).thenReturn(List.of(
                dept(DEPT_ID, 0L), dept(CHILD_DEPT_ID, DEPT_ID)));

        UserDataScopeVO vo = userDataScopeAppService.resolve(USER_ID);

        assertEquals("ALL", vo.getScope());
        assertEquals(List.of(DEPT_ID, CHILD_DEPT_ID), vo.getDeptIds());
        assertEquals(List.of("crm_sales"), vo.getRoleCodes());
        assertEquals(2, vo.getAttributes().size());
    }

    @Test
    @DisplayName("resolve：无属性时 tenant_admin 降级为全量")
    void shouldDefaultToAllForTenantAdmin() {
        mockUser(null);
        when(roleRepository.listRoleCodesByUserId(USER_ID)).thenReturn(List.of("tenant_admin"));
        when(userPermissionRepository.listByUserId(USER_ID)).thenReturn(List.of());

        UserDataScopeVO vo = userDataScopeAppService.resolve(USER_ID);

        assertEquals("ALL", vo.getScope());
        assertTrue(vo.getDeptIds().isEmpty(), "无部门时不应给出可见部门");
    }

    @Test
    @DisplayName("resolve：无属性且非管理角色时降级为本人")
    void shouldDefaultToSelfForNormalUser() {
        mockUser(DEPT_ID);
        when(roleRepository.listRoleCodesByUserId(USER_ID)).thenReturn(List.of("crm_sales"));
        when(userPermissionRepository.listByUserId(USER_ID)).thenReturn(List.of());
        when(deptRepository.findAll()).thenReturn(List.of(dept(DEPT_ID, 0L)));

        UserDataScopeVO vo = userDataScopeAppService.resolve(USER_ID);

        assertEquals("SELF", vo.getScope());
        assertEquals(List.of(DEPT_ID), vo.getDeptIds());
    }

    @Test
    @DisplayName("resolve：非法属性值被忽略并回落到角色判定，不放大权限")
    void shouldIgnoreIllegalAttributeValue() {
        mockUser(null);
        when(roleRepository.listRoleCodesByUserId(USER_ID)).thenReturn(List.of("crm_sales"));
        when(userPermissionRepository.listByUserId(USER_ID)).thenReturn(List.of(attr("EVERYTHING")));

        UserDataScopeVO vo = userDataScopeAppService.resolve(USER_ID);

        assertEquals("SELF", vo.getScope());
    }

    @Test
    @DisplayName("resolve：部门树多级展开且不含旁支")
    void shouldExpandDeptTreeWithoutSiblingBranch() {
        mockUser(CHILD_DEPT_ID);
        when(roleRepository.listRoleCodesByUserId(USER_ID)).thenReturn(List.of("mes_operator"));
        when(userPermissionRepository.listByUserId(USER_ID)).thenReturn(List.of());
        when(deptRepository.findAll()).thenReturn(List.of(
                dept(DEPT_ID, 0L), dept(CHILD_DEPT_ID, DEPT_ID),
                dept(GRAND_CHILD_DEPT_ID, CHILD_DEPT_ID), dept(OTHER_DEPT_ID, 0L)));

        UserDataScopeVO vo = userDataScopeAppService.resolve(USER_ID);

        assertEquals(List.of(CHILD_DEPT_ID, GRAND_CHILD_DEPT_ID), vo.getDeptIds());
    }

    @Test
    @DisplayName("resolve：部门已被删除时不给可见部门（不降级为全量）")
    void shouldReturnEmptyDeptIdsWhenDeptMissing() {
        mockUser(999L);
        when(roleRepository.listRoleCodesByUserId(USER_ID)).thenReturn(List.of("crm_sales"));
        when(userPermissionRepository.listByUserId(USER_ID)).thenReturn(List.of());
        when(deptRepository.findAll()).thenReturn(List.of(dept(DEPT_ID, 0L)));

        UserDataScopeVO vo = userDataScopeAppService.resolve(USER_ID);

        assertTrue(vo.getDeptIds().isEmpty());
    }

    @Test
    @DisplayName("resolve：用户不存在或跨租户时抛 BizException(NOT_FOUND)")
    void shouldRejectWhenUserMissing() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.empty());

        BizException ex = assertThrows(BizException.class, () -> userDataScopeAppService.resolve(USER_ID));

        assertEquals(ErrorCode.NOT_FOUND.getCode(), ex.getCode());
    }

    /**
     * 构造一个带部门的用户聚合（mock 只为取 ID 与部门）
     *
     * @param deptId 部门 ID
     */
    private void mockUser(Long deptId) {
        UserAggregate user = mock(UserAggregate.class);
        when(user.getId()).thenReturn(USER_ID);
        when(user.getDeptId()).thenReturn(deptId);
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user));
    }

    /**
     * 构造部门聚合
     *
     * @param id 部门 ID
     * @param parentId 父部门 ID
     * @return 部门聚合
     */
    private DeptAggregate dept(Long id, Long parentId) {
        return DeptAggregate.reconstitute(id, 1L, parentId, "部门" + id, 1, null, null, NOW, NOW);
    }

    /**
     * 构造 ABAC 属性（attrKey 固定 dataScope）
     *
     * @param value 属性值
     * @return 属性聚合
     */
    private UserPermissionAttributeAggregate attr(String value) {
        return UserPermissionAttributeAggregate.create(USER_ID, 1L, "dataScope", value);
    }
}
