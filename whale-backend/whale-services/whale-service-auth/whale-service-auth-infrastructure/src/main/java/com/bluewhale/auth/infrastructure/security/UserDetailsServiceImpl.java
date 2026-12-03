package com.bluewhale.auth.infrastructure.security;

import com.bluewhale.auth.domain.repository.RoleRepository;
import com.bluewhale.auth.domain.aggregate.UserAggregate;
import com.bluewhale.auth.domain.repository.UserRepository;
import com.bluewhale.auth.infrastructure.config.SuperAdminProperties;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * UserDetailsService 实现：按用户名经 {@link UserRepository} 加载 User 聚合，再装配角色
 * （DDD 迁移 Step 2 / T-DDD-4，REQ-ARCH-001）。
 *
 * <p>对外行为保持不变：用户不存在抛 {@link UsernameNotFoundException}；启用状态按
 * {@code status == 1} 判定。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class UserDetailsServiceImpl implements UserDetailsService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final SuperAdminProperties superAdminProperties;

    /**
     * 按用户名加载（Spring Security 标准接口方法）。
     *
     * <p><b>仅供 AuthenticationManager 登录链路使用</b>：调用前必须设置
     * {@link LoginTenantContext}（见 {@code SpringSecurityCredentialAuthenticator}），
     * 租户上下文缺失时抛 {@link UsernameNotFoundException}。JWT 过滤器等携带令牌的
     * 场景请改用 {@link #loadUserById(Long, Long)}，不要走本方法。</p>
     *
     * @param username 用户名
     * @return 登录用户详情
     * @throws UsernameNotFoundException 用户不存在或缺少租户上下文
     */
    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        Long tenantId = LoginTenantContext.current();
        if (tenantId == null) {
            throw new UsernameNotFoundException("缺少租户上下文: " + username);
        }
        UserAggregate user = userRepository.findByTenantIdAndUsername(tenantId, username)
                .orElseThrow(() -> new UsernameNotFoundException("用户不存在: " + username));
        // 角色必须按登录租户解析（Phase 5.1 起角色仓储要求租户上下文）
        Long previous = TenantContext.get();
        TenantContext.set(tenantId);
        try {
            List<String> roles = roleRepository.listRoleCodesByUserId(user.getId());
            // 超管退役开关：关闭时把 super_admin 账号按停用处理，登录与存量令牌一并失效
            boolean enabled = user.isEnabled() && superAdminProperties.allows(roles);
            return new LoginUser(tenantId, user.getId(), user.getUsername().value(), user.getPassword().value(),
                    user.getNickname(), roles, enabled, user.isMustChangePassword(),
                    user.getPasswordUpdatedTime());
        } finally {
            TenantContext.set(previous);
        }
    }

    /**
     * 按全局用户 ID 加载并装配「指定租户」下的角色（Wave 5.54 Phase 5.1）。
     *
     * <p>供刷新、切换与 JWT 过滤器使用：{@code sys_user} 归属首页租户，令牌租户可能是
     * 该用户切换后的其他租户，因此账号按 {@code userId} 跨租户加载，角色必须在目标
     * 租户上下文中解析（只取 {@code sys_role.tenant_id=目标租户} 的启用角色）。</p>
     *
     * @param userId 全局用户 ID（令牌 claim，切换前后不变）
     * @param tenantId 令牌租户 ID
     * @return 目标租户上下文下的登录用户
     * @throws UsernameNotFoundException 用户不存在或参数缺失
     */
    public LoginUser loadUserById(Long userId, Long tenantId) {
        if (userId == null || tenantId == null) {
            throw new UsernameNotFoundException("缺少用户或租户标识");
        }
        UserAggregate user = userRepository.findByIdAcrossTenants(userId)
                .orElseThrow(() -> new UsernameNotFoundException("用户不存在: " + userId));
        Long previous = TenantContext.get();
        TenantContext.set(tenantId);
        try {
            List<String> roles = roleRepository.listRoleCodesByUserId(userId);
            // 超管退役开关：关闭时把 super_admin 账号按停用处理，登录与存量令牌一并失效
            boolean enabled = user.isEnabled() && superAdminProperties.allows(roles);
            return new LoginUser(tenantId, user.getId(), user.getUsername().value(), user.getPassword().value(),
                    user.getNickname(), roles, enabled, user.isMustChangePassword(),
                    user.getPasswordUpdatedTime());
        } finally {
            TenantContext.set(previous);
        }
    }
}
