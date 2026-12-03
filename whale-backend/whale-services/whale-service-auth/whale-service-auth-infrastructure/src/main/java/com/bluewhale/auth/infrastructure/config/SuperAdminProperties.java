package com.bluewhale.auth.infrastructure.config;

import com.bluewhale.auth.domain.model.AuthRoleCodes;
import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * 超级管理员硬旁路开关（三员分立收尾）。
 *
 * <p>{@code super_admin} 在 {@code PermissionInterceptor} 中是代码级全量放行，
 * 通常的「停用账号」无法阻止已持有该角色的用户继续越权。等保交付要求三员分立后
 * 超管必须退役，因此提供本开关把「是否允许超管在线」变成可配置的运行时事实：</p>
 * <ul>
 *   <li>关闭时 {@link com.bluewhale.auth.infrastructure.security.UserDetailsServiceImpl}
 *       把超管账号按停用返回，登录与存量令牌（JWT 过滤器每请求重新加载用户）同时失效；</li>
 *   <li>关闭时 {@link com.bluewhale.auth.infrastructure.security.PermissionInterceptor}
 *       不再走超管放行分支，作为纵深防御；</li>
 *   <li>网关侧同名开关负责从身份头剥离 {@code super_admin}，避免存量令牌在网关
 *       继续注入超管角色。</li>
 * </ul>
 *
 * @author BlueWhale
 */
@Data
@ConfigurationProperties(prefix = "whale.auth.super-admin")
public class SuperAdminProperties {

    /**
     * 是否允许 {@code super_admin} 角色在线。
     * <p>默认 {@code true} 保持既有交付初始化行为；完成三员拆分并退役超管后置为
     * {@code false}（环境变量 {@code WHALE_AUTH_SUPER_ADMIN_ENABLED=false}）。</p>
     */
    private boolean enabled = true;

    /**
     * 判断给定角色集合是否允许激活。
     *
     * @param roles 角色编码集合，可为 {@code null}
     * @return 开关开启或集合不含 {@code super_admin} 时返回 {@code true}
     */
    public boolean allows(List<String> roles) {
        return enabled || roles == null || !roles.contains(AuthRoleCodes.SUPER_ADMIN);
    }
}
