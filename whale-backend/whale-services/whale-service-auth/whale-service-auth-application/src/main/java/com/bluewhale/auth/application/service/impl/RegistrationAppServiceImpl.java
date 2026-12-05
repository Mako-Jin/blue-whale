package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.application.model.DefaultRoleGroupKeys;
import com.bluewhale.auth.application.model.command.RegisterCommand;
import com.bluewhale.auth.application.model.result.RegisterResult;
import com.bluewhale.auth.application.model.result.RegistrationPolicyResult;
import com.bluewhale.auth.application.port.RoleConstraintChecker;
import com.bluewhale.auth.application.port.TenantConfigRepository;
import com.bluewhale.auth.application.service.DefaultRoleGroupResolver;
import com.bluewhale.auth.application.service.PasswordPolicyService;
import com.bluewhale.auth.application.service.RegistrationAppService;
import com.bluewhale.auth.application.service.RegistrationCaptchaService;
import com.bluewhale.auth.application.service.TenantAppService;
import com.bluewhale.auth.application.service.TenantMembershipAppService;
import com.bluewhale.auth.domain.aggregate.TenantAggregate;
import com.bluewhale.auth.domain.aggregate.UserAggregate;
import com.bluewhale.auth.domain.event.AuthDomainEvent.ChangeType;
import com.bluewhale.auth.domain.event.UserDomainEvent;
import com.bluewhale.auth.domain.model.vo.EncryptedPassword;
import com.bluewhale.auth.domain.model.vo.Username;
import com.bluewhale.auth.domain.repository.TenantRepository;
import com.bluewhale.auth.domain.repository.UserRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Map;

/**
 * 自助注册应用服务实现。
 *
 * <p>开关存放在 {@code sys_tenant_config}，键 {@value #SELF_REGISTER_CONFIG_KEY}，
 * 值固定为 JSON 布尔；未配置视为关闭（安全默认）。注册用户按租户配置的
 * 「注册默认角色组」绑定角色，未配置则不授予角色，后续由管理员按需授权。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class RegistrationAppServiceImpl implements RegistrationAppService {

    /** 租户自助注册开关的配置键（sys_tenant_config） */
    public static final String SELF_REGISTER_CONFIG_KEY = "auth.register.self-service-enabled";

    /** 用户状态：启用 */
    private static final int STATUS_ENABLED = 1;

    private final TenantAppService tenantAppService;
    private final TenantRepository tenantRepository;
    private final TenantConfigRepository tenantConfigRepository;
    private final UserRepository userRepository;
    private final PasswordPolicyService passwordPolicyService;
    private final TenantMembershipAppService tenantMembershipAppService;
    private final DomainEventPublisher domainEventPublisher;
    private final DefaultRoleGroupResolver defaultRoleGroupResolver;
    private final RoleConstraintChecker roleConstraintChecker;
    private final RegistrationCaptchaService registrationCaptchaService;

    /**
     * 查询租户注册策略
     *
     * @param tenantCode 租户编码，空表示默认租户
     * @return 注册策略
     */
    @Override
    public RegistrationPolicyResult policy(String tenantCode) {
        Long tenantId = tenantAppService.resolveEnabledTenantId(tenantCode);
        TenantAggregate tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new BizException(ErrorCode.UNAUTHORIZED.getCode(),
                        "auth.tenant.missing-or-disabled", "租户不存在或已停用"));
        return new RegistrationPolicyResult(tenant.getTenantCode(), tenant.getTenantName(),
                isSelfRegisterEnabled(tenantId), registrationCaptchaService.isEnabled(tenantId));
    }

    /**
     * 自助注册账号
     *
     * @param command 注册命令
     * @return 注册结果
     */
    @Override
    @Transactional(rollbackFor = Exception.class)
    public RegisterResult register(RegisterCommand command) {
        Long tenantId = tenantAppService.resolveEnabledTenantId(command.tenantCode());
        if (!isSelfRegisterEnabled(tenantId)) {
            throw new BizException(ErrorCode.FORBIDDEN.getCode(), "auth.register.disabled",
                    "该租户未开放自助注册，请联系管理员添加账号");
        }
        // 租户开启验证码时先校验，避免无效请求进入用户创建与角色绑定链路
        registrationCaptchaService.verifyOrThrow(tenantId, command.captchaId(), command.captchaAnswer());
        // 免认证链路没有网关注入的租户上下文：显式绑定并在结束后恢复，避免污染其他调用
        Long previousTenantId = TenantContext.get();
        TenantContext.set(tenantId);
        try {
            Username username = Username.of(command.username());
            if (userRepository.existsByUsername(tenantId, username.value())) {
                throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.user.username-exists", "用户名已存在");
            }
            passwordPolicyService.validate(command.rawPassword(), username.value());
            EncryptedPassword password = EncryptedPassword.of(
                    passwordPolicyService.encode(command.rawPassword()));
            String nickname = StringUtils.hasText(command.nickname()) ? command.nickname() : username.value();
            UserAggregate user = UserAggregate.create(tenantId, username, password, nickname,
                    null, command.email(), null, null, STATUS_ENABLED);
            UserAggregate persisted = userRepository.save(user);
            tenantMembershipAppService.ensureHomeMembership(persisted.getId(), tenantId);
            passwordPolicyService.recordHistory(tenantId, persisted.getId(), persisted.getPassword().value());
            // 按租户「注册默认角色组」绑定角色（未配置/组停用则不绑定）
            List<Long> defaultRoleIds = defaultRoleGroupResolver.resolveRoleIds(tenantId,
                    DefaultRoleGroupKeys.REGISTER);
            if (!defaultRoleIds.isEmpty()) {
                roleConstraintChecker.checkAssignRoles(tenantId, persisted.getId(), defaultRoleIds);
                userRepository.replaceRoles(persisted.getId(), defaultRoleIds);
            }
            domainEventPublisher.publish(new UserDomainEvent(persisted.getId(), ChangeType.CREATED));
            log.info("自助注册成功: tenantId={}, userId={}, username={}",
                    tenantId, persisted.getId(), username.value());
            return new RegisterResult(persisted.getId(), username.value(), nickname, command.tenantCode());
        } finally {
            TenantContext.set(previousTenantId);
        }
    }

    /**
     * 读取租户自助注册开关（未配置视为关闭）
     *
     * @param tenantId 租户 ID
     * @return 开启返回 true
     */
    private boolean isSelfRegisterEnabled(Long tenantId) {
        Map<String, String> values = tenantConfigRepository.findValues(tenantId,
                List.of(SELF_REGISTER_CONFIG_KEY));
        String raw = values.get(SELF_REGISTER_CONFIG_KEY);
        return raw != null && "true".equalsIgnoreCase(raw.trim());
    }
}
