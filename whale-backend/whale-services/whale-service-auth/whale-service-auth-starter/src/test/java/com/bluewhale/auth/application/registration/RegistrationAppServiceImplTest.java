package com.bluewhale.auth.application.registration;

import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.application.model.command.RegisterCommand;
import com.bluewhale.auth.application.model.result.RegisterResult;
import com.bluewhale.auth.application.model.result.RegistrationPolicyResult;
import com.bluewhale.auth.application.port.RoleConstraintChecker;
import com.bluewhale.auth.application.port.TenantConfigRepository;
import com.bluewhale.auth.application.service.DefaultRoleGroupResolver;
import com.bluewhale.auth.application.service.PasswordPolicyService;
import com.bluewhale.auth.application.service.RegistrationCaptchaService;
import com.bluewhale.auth.application.service.TenantAppService;
import com.bluewhale.auth.application.service.TenantMembershipAppService;
import com.bluewhale.auth.application.service.impl.RegistrationAppServiceImpl;
import com.bluewhale.auth.domain.aggregate.TenantAggregate;
import com.bluewhale.auth.domain.aggregate.UserAggregate;
import com.bluewhale.auth.domain.model.vo.EncryptedPassword;
import com.bluewhale.auth.domain.model.vo.Username;
import com.bluewhale.auth.domain.repository.TenantRepository;
import com.bluewhale.auth.domain.repository.UserRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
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
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 自助注册应用服务单元测试：开关判定、租户上下文恢复与建号链路。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class RegistrationAppServiceImplTest {

    private static final long TENANT_ID = 2L;
    private static final long USER_ID = 900L;
    private static final String TENANT_CODE = "acme";
    private static final String KEY = RegistrationAppServiceImpl.SELF_REGISTER_CONFIG_KEY;
    /** 合法 BCrypt 密文（EncryptedPassword 会校验前缀），仅用于单测占位 */
    private static final String ENCODED = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

    @Mock
    private TenantAppService tenantAppService;

    @Mock
    private TenantRepository tenantRepository;

    @Mock
    private TenantConfigRepository tenantConfigRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordPolicyService passwordPolicyService;

    @Mock
    private TenantMembershipAppService tenantMembershipAppService;

    @Mock
    private DomainEventPublisher domainEventPublisher;

    @Mock
    private DefaultRoleGroupResolver defaultRoleGroupResolver;

    @Mock
    private RoleConstraintChecker roleConstraintChecker;

    @Mock
    private RegistrationCaptchaService registrationCaptchaService;

    @InjectMocks
    private RegistrationAppServiceImpl service;

    @BeforeEach
    void stubDefaultRoles() {
        lenient().when(defaultRoleGroupResolver.resolveRoleIds(anyLong(), anyString())).thenReturn(List.of());
    }

    @AfterEach
    void clearTenantContext() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("policy：租户配置为 true 时返回允许注册")
    void policyReturnsEnabled() {
        when(tenantAppService.resolveEnabledTenantId(TENANT_CODE)).thenReturn(TENANT_ID);
        when(tenantRepository.findById(TENANT_ID)).thenReturn(Optional.of(tenant()));
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of(KEY, "true"));

        RegistrationPolicyResult result = service.policy(TENANT_CODE);

        assertTrue(result.selfRegisterEnabled());
        assertEquals(TENANT_CODE, result.tenantCode());
    }

    @Test
    @DisplayName("policy：未配置开关时默认关闭")
    void policyReturnsDisabledByDefault() {
        when(tenantAppService.resolveEnabledTenantId(TENANT_CODE)).thenReturn(TENANT_ID);
        when(tenantRepository.findById(TENANT_ID)).thenReturn(Optional.of(tenant()));
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of());

        RegistrationPolicyResult result = service.policy(TENANT_CODE);

        assertFalse(result.selfRegisterEnabled());
    }

    @Test
    @DisplayName("policy：验证码开关透出到注册策略")
    void policyReturnsCaptchaEnabled() {
        when(tenantAppService.resolveEnabledTenantId(TENANT_CODE)).thenReturn(TENANT_ID);
        when(tenantRepository.findById(TENANT_ID)).thenReturn(Optional.of(tenant()));
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of(KEY, "true"));
        when(registrationCaptchaService.isEnabled(TENANT_ID)).thenReturn(true);

        RegistrationPolicyResult result = service.policy(TENANT_CODE);

        assertTrue(result.selfRegisterEnabled());
        assertTrue(result.captchaEnabled());
    }

    @Test
    @DisplayName("register：租户未开启自助注册时拒绝")
    void registerRejectsWhenDisabled() {
        when(tenantAppService.resolveEnabledTenantId(TENANT_CODE)).thenReturn(TENANT_ID);
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of());

        assertThrows(BizException.class,
                () -> service.register(new RegisterCommand(TENANT_CODE, "alice", "Passw0rd!", null, null,
                        null, null)));
    }

    @Test
    @DisplayName("register：验证码校验失败时不创建用户")
    void registerRejectsWhenCaptchaInvalid() {
        when(tenantAppService.resolveEnabledTenantId(TENANT_CODE)).thenReturn(TENANT_ID);
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of(KEY, "true"));
        doThrow(new BizException(400, "auth.register.captcha-invalid", "验证码错误"))
                .when(registrationCaptchaService).verifyOrThrow(TENANT_ID, "cid", "1");

        assertThrows(BizException.class,
                () -> service.register(new RegisterCommand(TENANT_CODE, "alice", "Passw0rd!", null, null,
                        "cid", "1")));
        verify(userRepository, never()).save(any(UserAggregate.class));
    }

    @Test
    @DisplayName("register：开关开启时创建用户、写首页关系并恢复租户上下文")
    void registerCreatesUser() {
        when(tenantAppService.resolveEnabledTenantId(TENANT_CODE)).thenReturn(TENANT_ID);
        when(tenantConfigRepository.findValues(TENANT_ID, List.of(KEY))).thenReturn(Map.of(KEY, "true"));
        when(userRepository.existsByUsername(TENANT_ID, "alice")).thenReturn(false);
        when(passwordPolicyService.encode("Passw0rd!")).thenReturn(ENCODED);
        when(userRepository.save(any(UserAggregate.class))).thenReturn(persisted());

        RegisterResult result = service.register(
                new RegisterCommand(TENANT_CODE, "alice", "Passw0rd!", "爱丽丝", "alice@example.com",
                        null, null));

        assertEquals(USER_ID, result.userId());
        assertEquals("alice", result.username());
        verify(registrationCaptchaService).verifyOrThrow(TENANT_ID, null, null);
        verify(tenantMembershipAppService).ensureHomeMembership(USER_ID, TENANT_ID);
        verify(passwordPolicyService).recordHistory(TENANT_ID, USER_ID, ENCODED);
        verify(domainEventPublisher).publish(any());
        assertNull(TenantContext.get());
    }

    private TenantAggregate tenant() {
        LocalDateTime now = LocalDateTime.now();
        return TenantAggregate.reconstitute(TENANT_ID, TENANT_CODE, "Acme", TenantAggregate.TYPE_TENANT,
                TenantAggregate.STATUS_ENABLED, null, null, now, now);
    }

    private UserAggregate persisted() {
        LocalDateTime now = LocalDateTime.now();
        return UserAggregate.reconstitute(USER_ID, TENANT_ID, Username.of("alice"),
                EncryptedPassword.of(ENCODED), "爱丽丝", null, "alice@example.com", null, null,
                UserAggregate.STATUS_ENABLED, null, null, now, now);
    }
}
