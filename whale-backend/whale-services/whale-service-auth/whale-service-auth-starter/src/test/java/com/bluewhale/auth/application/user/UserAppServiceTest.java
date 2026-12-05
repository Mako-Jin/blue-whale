package com.bluewhale.auth.application.user;

import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.application.service.TenantMembershipAppService;
import com.bluewhale.auth.application.model.command.AssignUserRolesCommand;
import com.bluewhale.auth.application.model.command.ChangeUserStatusCommand;
import com.bluewhale.auth.application.model.command.CreateUserCommand;
import com.bluewhale.auth.application.model.command.UpdateUserCommand;
import com.bluewhale.auth.application.service.PasswordPolicyService;
import com.bluewhale.auth.application.service.impl.TemporaryPasswordGenerator;
import com.bluewhale.auth.application.model.query.UserPageQuery;
import com.bluewhale.auth.domain.event.AuthDomainEvent.ChangeType;
import com.bluewhale.auth.domain.event.UserDomainEvent;
import com.bluewhale.auth.domain.model.vo.EncryptedPassword;
import com.bluewhale.auth.domain.model.vo.Username;
import com.bluewhale.auth.domain.repository.RoleRepository;
import com.bluewhale.auth.domain.aggregate.UserAggregate;
import com.bluewhale.auth.domain.repository.UserRepository;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.auth.application.model.vo.ResetPasswordVO;
import com.bluewhale.auth.application.model.vo.UserVO;
import com.bluewhale.auth.application.port.RoleConstraintChecker;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.core.result.PageResult;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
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
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;
import com.bluewhale.auth.application.service.DefaultRoleGroupResolver;
import com.bluewhale.auth.application.service.UserAppService;
import com.bluewhale.auth.application.service.impl.UserAppServiceImpl;

/**
 * {@link UserAppService} 单元测试：用户分页/详情/增删改、启停与角色分配（AUTH-17 / T-DDD-9）。
 *
 * <p>纯 Mockito 单测，不启动 Spring 上下文、不连库；校验文案与旧 {@code SysUserServiceImpl} 一致。</p>
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class UserAppServiceTest {

    private static final long USER_ID = 2L;
    private static final String CIPHER = "$2a$10$abcdefghijklmnopqrstuv";
    private static final String NEW_CIPHER = "$2a$10$newencodedciphervalue";
    /** 满足默认策略的明文口令（12 位以上、含大小写/数字/特殊字符、不含用户名） */
    private static final String STRONG_PASSWORD = "Str0ng@Passw0rd";
    /** 口令最小长度（默认策略值） */
    private static final int MIN_LENGTH = 12;
    /** 管理员重置口令时生成的一次性临时口令 */
    private static final String TEMPORARY_PASSWORD = "Tmp#5Ghz9!Kl";
    private static final LocalDateTime CREATED = LocalDateTime.of(2026, 1, 1, 9, 0, 0);
    private static final LocalDateTime UPDATED = LocalDateTime.of(2026, 1, 2, 9, 0, 0);

    @Mock
    private UserRepository userRepository;

    @Mock
    private RoleRepository roleRepository;

    @Mock
    private PasswordPolicyService passwordPolicyService;

    @Mock
    private TemporaryPasswordGenerator temporaryPasswordGenerator;

    @Mock
    private DomainEventPublisher eventPublisher;

    @Mock
    private TenantMembershipAppService tenantMembershipAppService;

    @Mock
    private RoleConstraintChecker roleConstraintChecker;

    @Mock
    private DefaultRoleGroupResolver defaultRoleGroupResolver;

    @InjectMocks
    private UserAppServiceImpl userAppService;

    @BeforeEach
    void bindTenant() {
        TenantContext.set(1L);
        lenient().when(defaultRoleGroupResolver.resolveRoleIds(anyLong(), anyString()))
                .thenReturn(List.of());
    }

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    private static UserAggregate user(String nickname) {
        return UserAggregate.reconstitute(USER_ID, 1L, Username.of("alice_01"), EncryptedPassword.of(CIPHER), nickname,
                "13800000000", "a@b.com", "avatar.png", 3L, UserAggregate.STATUS_ENABLED,
                LocalDateTime.of(2026, 1, 1, 8, 0, 0), CREATED, UPDATED);
    }

    @Test
    @DisplayName("page：透传分页条件并逐条映射为 UserVO")
    void shouldPageUsers() {
        when(userRepository.page(1L, 10L, "ali"))
                .thenReturn(new UserRepository.UserPage(List.of(user("Alice")), 1L));

        PageResult<UserVO> result = userAppService.page(new UserPageQuery(1L, 10L, "ali"));

        assertEquals(1, result.getRecords().size());
        assertEquals(1L, result.getTotal());
        assertEquals(1L, result.getCurrent());
        assertEquals(10L, result.getSize());
        assertEquals("alice_01", result.getRecords().get(0).getUsername());
    }

    @Test
    @DisplayName("getDetail：命中时返回用户视图对象")
    void shouldGetDetailWhenExists() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user("Alice")));

        UserVO vo = userAppService.getDetail(USER_ID);

        assertEquals(USER_ID, vo.getId());
        assertEquals("Alice", vo.getNickname());
    }

    @Test
    @DisplayName("getDetail：不存在时抛 BizException(NOT_FOUND)")
    void shouldRejectGetDetailWhenMissing() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.empty());

        BizException ex = assertThrows(BizException.class, () -> userAppService.getDetail(USER_ID));

        assertEquals(ErrorCode.NOT_FOUND.getCode(), ex.getCode());
        assertEquals(ErrorCode.NOT_FOUND.getMessage(), ex.getMessage());
    }

    @Test
    @DisplayName("create：用户名已存在时抛 BizException 且不落库、不加密")
    void shouldRejectCreateWhenUsernameExists() {
        when(userRepository.existsByUsername(1L, "alice_01")).thenReturn(true);

        BizException ex = assertThrows(BizException.class, () -> userAppService.create(
                new CreateUserCommand("alice_01", "pwd123", "Alice", null, null, null, null, null)));

        assertEquals(ErrorCode.PARAM_ERROR.getCode(), ex.getCode());
        assertEquals("用户名已存在", ex.getMessage());
        verify(userRepository, never()).save(any(UserAggregate.class));
        verify(passwordPolicyService, never()).encode(any());
    }

    @Test
    @DisplayName("create：用户名可用时按策略加密口令并落库，默认启用")
    void shouldCreateUserWhenUsernameAvailable() {
        when(userRepository.existsByUsername(1L, "alice_01")).thenReturn(false);
        when(passwordPolicyService.encode(STRONG_PASSWORD)).thenReturn(NEW_CIPHER);
        when(userRepository.save(any(UserAggregate.class))).thenReturn(UserAggregate.reconstitute(USER_ID, 1L,
                Username.of("alice_01"), EncryptedPassword.of(NEW_CIPHER), "Alice", "138", "a@b.com",
                "avatar.png", 3L, UserAggregate.STATUS_ENABLED, null, CREATED, UPDATED));

        UserVO vo = userAppService.create(
                new CreateUserCommand("alice_01", STRONG_PASSWORD, "Alice", "138", "a@b.com", "avatar.png", 3L, null));

        assertEquals("alice_01", vo.getUsername());
        assertEquals("Alice", vo.getNickname());
        assertEquals("avatar.png", vo.getAvatar());
        assertEquals(UserAggregate.STATUS_ENABLED, vo.getStatus());
        verify(passwordPolicyService).validate(STRONG_PASSWORD, "alice_01");
        verify(passwordPolicyService).recordHistory(1L, USER_ID, NEW_CIPHER);
        verify(userRepository).save(any(UserAggregate.class));
        // 一人多租户：新建账号必须写入首页租户关系
        verify(tenantMembershipAppService).ensureHomeMembership(USER_ID, 1L);
        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.CREATED));
    }

    @Test
    @DisplayName("update：停用优先发布 USER_DISABLED，口令非空时按策略校验并重新加密")
    void shouldReencodePasswordAndApplyProfileOnUpdate() {
        UserAggregate stored = user("旧昵称");
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(stored));
        when(passwordPolicyService.encode(STRONG_PASSWORD)).thenReturn(NEW_CIPHER);

        UserVO vo = userAppService.update(USER_ID, new UpdateUserCommand(STRONG_PASSWORD, "新昵称",
                "13900000000", "n@b.com", "new-avatar.png", 4L, UserAggregate.STATUS_DISABLED));

        assertEquals("新昵称", vo.getNickname());
        assertEquals("13900000000", vo.getPhone());
        assertEquals("new-avatar.png", vo.getAvatar());
        assertEquals(4L, vo.getDeptId());
        assertEquals(UserAggregate.STATUS_DISABLED, vo.getStatus());
        assertEquals(NEW_CIPHER, stored.getPassword().value());
        verify(passwordPolicyService).validate(STRONG_PASSWORD, "alice_01");
        verify(passwordPolicyService).ensureNotReused(1L, USER_ID, CIPHER, STRONG_PASSWORD);
        verify(userRepository).save(stored);
        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.USER_DISABLED));
    }

    @Test
    @DisplayName("update：仅资料变更发布 UPDATED，不触发缓存/令牌动作")
    void shouldPublishUpdatedWhenOnlyProfileChanged() {
        UserAggregate stored = user("旧昵称");
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(stored));

        userAppService.update(USER_ID, new UpdateUserCommand(null, "新昵称",
                "13900000000", "n@b.com", "new-avatar.png", 4L, UserAggregate.STATUS_ENABLED));

        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.UPDATED));
    }

    @Test
    @DisplayName("update：仅改密发布 PASSWORD_CHANGED，按策略校验并写入口令历史")
    void shouldPublishPasswordChangedWhenOnlyPasswordChanged() {
        UserAggregate stored = user("Alice");
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(stored));
        when(passwordPolicyService.encode(STRONG_PASSWORD)).thenReturn(NEW_CIPHER);

        userAppService.update(USER_ID, new UpdateUserCommand(STRONG_PASSWORD, "Alice",
                "13800000000", "a@b.com", "avatar.png", 3L, null));

        verify(passwordPolicyService).validate(STRONG_PASSWORD, "alice_01");
        verify(passwordPolicyService).recordHistory(1L, USER_ID, NEW_CIPHER);
        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.PASSWORD_CHANGED));
    }

    @Test
    @DisplayName("update：启用状态变化发布 STATUS_CHANGED，失效权限缓存")
    void shouldPublishStatusChangedWhenEnabling() {
        UserAggregate stored = UserAggregate.reconstitute(USER_ID, 1L, Username.of("alice_01"),
                EncryptedPassword.of(CIPHER), "Alice", "13800000000", "a@b.com", "avatar.png", 3L,
                UserAggregate.STATUS_DISABLED, LocalDateTime.of(2026, 1, 1, 8, 0, 0), CREATED, UPDATED);
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(stored));

        userAppService.update(USER_ID, new UpdateUserCommand(null, "Alice",
                "13800000000", "a@b.com", "avatar.png", 3L, UserAggregate.STATUS_ENABLED));

        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.STATUS_CHANGED));
    }

    @Test
    @DisplayName("resetPassword：生成一次性临时口令、置强制首登改密并撤销存量令牌（REQ-SEC-023）")
    void shouldResetPasswordWithTemporaryPassword() {
        UserAggregate stored = user("Alice");
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(stored));
        when(passwordPolicyService.minLength()).thenReturn(MIN_LENGTH);
        when(temporaryPasswordGenerator.generate(MIN_LENGTH)).thenReturn(TEMPORARY_PASSWORD);
        when(passwordPolicyService.encode(TEMPORARY_PASSWORD)).thenReturn(NEW_CIPHER);

        ResetPasswordVO vo = userAppService.resetPassword(USER_ID);

        assertEquals(Long.valueOf(USER_ID), vo.getUserId());
        assertEquals("alice_01", vo.getUsername());
        assertEquals(TEMPORARY_PASSWORD, vo.getTemporaryPassword());
        assertTrue(vo.isMustChangePassword());
        assertEquals(NEW_CIPHER, stored.getPassword().value());
        assertTrue(stored.isMustChangePassword());
        verify(userRepository).save(stored);
        verify(passwordPolicyService).recordHistory(1L, USER_ID, NEW_CIPHER);
        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.PASSWORD_CHANGED));
    }

    @Test
    @DisplayName("update：策略要求首登改密时，管理员代改口令后置强制改密标记（REQ-SEC-023）")
    void shouldMarkMustChangePasswordOnUpdatePasswordWhenPolicyEnabled() {
        UserAggregate stored = UserAggregate.reconstitute(USER_ID, 1L, Username.of("alice_01"), EncryptedPassword.of(CIPHER),
                "Alice", "13800000000", "a@b.com", "avatar.png", 3L, UserAggregate.STATUS_ENABLED, 0,
                LocalDateTime.of(2026, 1, 1, 8, 0, 0), CREATED, UPDATED);
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(stored));
        when(passwordPolicyService.encode(STRONG_PASSWORD)).thenReturn(NEW_CIPHER);
        when(passwordPolicyService.isForceChangeOnCreate()).thenReturn(true);

        userAppService.update(USER_ID, new UpdateUserCommand(STRONG_PASSWORD, "Alice",
                "13800000000", "a@b.com", "avatar.png", 3L, null));

        assertTrue(stored.isMustChangePassword());
        assertEquals(NEW_CIPHER, stored.getPassword().value());
        verify(userRepository).save(stored);
    }

    @Test
    @DisplayName("update：策略不要求首登改密时，管理员代改口令后清除强制改密标记")
    void shouldClearMustChangePasswordOnUpdatePasswordWhenPolicyDisabled() {
        UserAggregate stored = UserAggregate.reconstitute(USER_ID, 1L, Username.of("alice_01"), EncryptedPassword.of(CIPHER),
                "Alice", "13800000000", "a@b.com", "avatar.png", 3L, UserAggregate.STATUS_ENABLED, 1,
                LocalDateTime.of(2026, 1, 1, 8, 0, 0), CREATED, UPDATED);
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(stored));
        when(passwordPolicyService.encode(STRONG_PASSWORD)).thenReturn(NEW_CIPHER);
        when(passwordPolicyService.isForceChangeOnCreate()).thenReturn(false);

        userAppService.update(USER_ID, new UpdateUserCommand(STRONG_PASSWORD, "Alice",
                "13800000000", "a@b.com", "avatar.png", 3L, null));

        assertFalse(stored.isMustChangePassword());
        assertEquals(NEW_CIPHER, stored.getPassword().value());
        verify(userRepository).save(stored);
    }

    @Test
    @DisplayName("changeStatus：非法状态抛 BizException 且不落库、不发布事件")
    void shouldRejectIllegalStatus() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user("Alice")));

        BizException ex = assertThrows(BizException.class,
                () -> userAppService.changeStatus(USER_ID, new ChangeUserStatusCommand(9)));

        assertEquals(ErrorCode.PARAM_ERROR.getCode(), ex.getCode());
        assertEquals("状态值非法，仅支持 1（启用）/ 0（停用）", ex.getMessage());
        verify(userRepository, never()).save(any(UserAggregate.class));
        verify(eventPublisher, never()).publish(any());
    }

    @Test
    @DisplayName("changeStatus：停用落库并发布 USER_DISABLED 事件")
    void shouldChangeStatusAndPublishEvent() {
        UserAggregate stored = user("Alice");
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(stored));

        userAppService.changeStatus(USER_ID, new ChangeUserStatusCommand(UserAggregate.STATUS_DISABLED));

        assertEquals(UserAggregate.STATUS_DISABLED, stored.getStatus());
        verify(userRepository).save(stored);
        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.USER_DISABLED));
    }

    @Test
    @DisplayName("changeStatus：启用落库并发布 STATUS_CHANGED 事件")
    void shouldPublishStatusChangedWhenEnablingStatus() {
        UserAggregate stored = UserAggregate.reconstitute(USER_ID, 1L, Username.of("alice_01"),
                EncryptedPassword.of(CIPHER), "Alice", "13800000000", "a@b.com", "avatar.png", 3L,
                UserAggregate.STATUS_DISABLED, LocalDateTime.of(2026, 1, 1, 8, 0, 0), CREATED, UPDATED);
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(stored));

        userAppService.changeStatus(USER_ID, new ChangeUserStatusCommand(UserAggregate.STATUS_ENABLED));

        assertEquals(UserAggregate.STATUS_ENABLED, stored.getStatus());
        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.STATUS_CHANGED));
    }

    @Test
    @DisplayName("delete：删除用户并发布 DELETED 事件")
    void shouldDeleteUserAndPublishEvent() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user("Alice")));

        userAppService.delete(USER_ID);

        verify(userRepository).deleteById(USER_ID);
        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.DELETED));
    }

    @Test
    @DisplayName("assignRoles：存在无效角色 ID 时抛 BizException 且不写关联、不发布事件")
    void shouldRejectAssignRolesWhenRoleInvalid() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user("Alice")));
        List<Long> roleIds = List.of(1L, 2L);
        when(roleRepository.countByIds(anyList())).thenReturn(1L);

        BizException ex = assertThrows(BizException.class,
                () -> userAppService.assignRoles(USER_ID, new AssignUserRolesCommand(roleIds)));

        assertEquals(ErrorCode.PARAM_ERROR.getCode(), ex.getCode());
        assertEquals("存在无效的角色ID", ex.getMessage());
        verify(userRepository, never()).replaceRoles(any(), anyList());
        verify(eventPublisher, never()).publish(any());
    }

    @Test
    @DisplayName("assignRoles：角色全部有效时重建关联并发布 ROLES_ASSIGNED 事件")
    void shouldAssignRolesAndPublishEvent() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user("Alice")));
        List<Long> roleIds = List.of(1L, 2L);
        when(roleRepository.countByIds(anyList())).thenReturn(2L);

        userAppService.assignRoles(USER_ID, new AssignUserRolesCommand(roleIds));

        verify(userRepository).replaceRoles(USER_ID, roleIds);
        verify(eventPublisher).publish(new UserDomainEvent(USER_ID, ChangeType.ROLES_ASSIGNED));
    }

    @Test
    @DisplayName("listRoleIds：委托仓储返回角色 ID 列表")
    void shouldListRoleIds() {
        when(userRepository.listRoleIds(USER_ID)).thenReturn(List.of(1L, 2L));

        List<Long> roleIds = userAppService.listRoleIds(USER_ID);

        assertEquals(List.of(1L, 2L), roleIds);
    }
}
