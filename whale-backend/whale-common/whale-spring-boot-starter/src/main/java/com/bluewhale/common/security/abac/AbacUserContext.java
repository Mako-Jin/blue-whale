package com.bluewhale.common.security.abac;

import org.springframework.util.StringUtils;

import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * 数据策略判权主体上下文（ABAC-M1）：由网关可信身份头解析（用户 / 角色 / 部门 / 租户）。
 *
 * @param userId 用户 ID（可空）
 * @param roles 角色编码集合
 * @param deptId 部门 ID（可空；网关注入 {@code X-User-Dept-Id} 时可用）
 * @param tenantId 租户 ID（可空）
 * @author BlueWhale
 */
public record AbacUserContext(String userId, Set<String> roles, String deptId, String tenantId) {

    /**
     * 紧凑构造器：归一化角色集合为不可变集合
     */
    public AbacUserContext {
        roles = roles == null ? Collections.emptySet() : Collections.unmodifiableSet(new LinkedHashSet<>(roles));
    }

    /**
     * 是否已登录主体（存在用户 ID）
     *
     * @return 已登录返回 {@code true}
     */
    public boolean authenticated() {
        return StringUtils.hasText(userId);
    }

    /**
     * 是否拥有指定角色
     *
     * @param role 角色编码
     * @return 拥有返回 {@code true}
     */
    public boolean hasRole(String role) {
        return role != null && roles.contains(role);
    }
}
