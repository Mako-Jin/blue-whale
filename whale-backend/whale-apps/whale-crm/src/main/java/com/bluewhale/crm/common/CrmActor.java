package com.bluewhale.crm.common;

import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * CRM 当前操作人（由网关注入的可信身份头解析）。
 *
 * <p>服务自身不解析 JWT、不查询 auth 库；角色与权限集合只用于数据范围与脱敏判定。
 * 缺失 {@code userId} 时按失败关闭处理：普通数据范围退化为「无可见数据」，
 * 写操作直接抛出 {@link CrmErrorCode#ACTOR_REQUIRED}。</p>
 *
 * @author BlueWhale
 */
public final class CrmActor {

    /** 可查看全量客户数据的角色（管理员 / 销售主管 / 分析角色） */
    private static final Set<String> ALL_DATA_SCOPE_ROLES =
            Set.of("tenant_admin", "crm_admin", "crm_sales_manager", "crm_analyst");

    /** 明文敏感字段权限码（手机 / 邮箱 / 税号） */
    private static final String SENSITIVE_PERMISSION = CrmPermissions.SENSITIVE_VIEW;

    /** 用户 ID（缺失为 null） */
    private final Long userId;

    /** 用户名 */
    private final String username;

    /** 角色集合 */
    private final Set<String> roles;

    /** 权限码集合 */
    private final Set<String> permissions;

    /** 数据范围（auth 解析结果；未解析时为 null） */
    private final CrmDataScope dataScope;

    /**
     * 构造操作人（未解析数据范围，按角色口径判定）。
     *
     * @param userId 用户 ID，可为 null
     * @param username 用户名，可为 null
     * @param roles 角色集合，可为 null
     * @param permissions 权限码集合，可为 null
     */
    public CrmActor(Long userId, String username, Set<String> roles, Set<String> permissions) {
        this(userId, username, roles, permissions, null);
    }

    /**
     * 构造操作人。
     *
     * @param userId 用户 ID，可为 null
     * @param username 用户名，可为 null
     * @param roles 角色集合，可为 null
     * @param permissions 权限码集合，可为 null
     * @param dataScope 数据范围，可为 null（表示 auth 未解析或不可用，退回角色口径）
     */
    public CrmActor(Long userId, String username, Set<String> roles, Set<String> permissions,
                    CrmDataScope dataScope) {
        this.userId = userId;
        this.username = username;
        this.roles = roles == null ? Collections.emptySet() : Collections.unmodifiableSet(new LinkedHashSet<>(roles));
        this.permissions = permissions == null
                ? Collections.emptySet() : Collections.unmodifiableSet(new LinkedHashSet<>(permissions));
        this.dataScope = dataScope;
    }

    /**
     * 构造匿名操作人：无身份、无角色、无权限。
     *
     * @return 匿名操作人
     */
    public static CrmActor anonymous() {
        return new CrmActor(null, null, Collections.emptySet(), Collections.emptySet());
    }

    /**
     * 查询用户 ID。
     *
     * @return 用户 ID，可能为 null
     */
    public Long getUserId() {
        return userId;
    }

    /**
     * 查询用户名。
     *
     * @return 用户名，可能为 null
     */
    public String getUsername() {
        return username;
    }

    /**
     * 查询角色集合。
     *
     * @return 不可变角色集合
     */
    public Set<String> getRoles() {
        return roles;
    }

    /**
     * 查询权限码集合。
     *
     * @return 不可变权限集合
     */
    public Set<String> getPermissions() {
        return permissions;
    }

    /**
     * 获取必填用户 ID。
     *
     * @return 用户 ID
     */
    public Long requireUserId() {
        if (userId == null || userId <= 0) {
            throw CrmErrorCode.exception(CrmErrorCode.ACTOR_REQUIRED);
        }
        return userId;
    }

    /**
     * 是否拥有任意指定角色。
     *
     * @param codes 角色编码
     * @return 命中任意角色返回 true
     */
    public boolean hasRole(String... codes) {
        if (codes == null) {
            return false;
        }
        for (String code : codes) {
            if (code != null && roles.contains(code)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 查询数据范围（auth 解析结果）。
     *
     * @return 数据范围；未解析时为 null
     */
    public CrmDataScope getDataScope() {
        return dataScope;
    }

    /**
     * 是否可查看全量客户数据。
     *
     * <p>判定顺序体现「取宽」原则：auth 明确授予 {@code ALL}，或命中 CRM 的租户级业务角色，
     * 两者任一成立即为全量。ABAC 只对没有租户级角色的用户生效——给销售主管配
     * {@code DEPT} 不会收窄他的视角，要收窄应摘掉角色；这与 auth 内部「多条属性取最宽」
     * 的合并口径一致，避免同一份配置在不同服务里得出相反结论。</p>
     *
     * @return 全量数据范围返回 true
     */
    public boolean allDataScope() {
        if (dataScope != null && dataScope.all()) {
            return true;
        }
        for (String role : ALL_DATA_SCOPE_ROLES) {
            if (roles.contains(role)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 计算生效的数据范围（供列表查询收口使用）。
     *
     * @return 全量返回 {@link CrmDataScope#all}；未解析范围时退回本人范围（失败关闭）
     */
    public CrmDataScope effectiveDataScope() {
        if (allDataScope()) {
            return CrmDataScope.all(userId);
        }
        return dataScope == null ? CrmDataScope.self(userId) : dataScope;
    }

    /**
     * 是否可访问指定归属的数据行。
     *
     * <p>命中任一条件即可：全量范围、负责人是本人、归属部门在可见部门集合内。
     * 部门入参为空时只按负责人判定，避免脏数据（部门为空）被误判成可见。</p>
     *
     * @param ownerId 数据负责人，可为 null
     * @param deptId 数据归属部门，可为 null
     * @return 可访问返回 true
     */
    public boolean canAccess(Long ownerId, Long deptId) {
        if (allDataScope()) {
            return true;
        }
        if (userId != null && userId.equals(ownerId)) {
            return true;
        }
        return dataScope != null && dataScope.containsDept(deptId);
    }

    /**
     * 是否可查看明文手机 / 邮箱 / 税号。
     *
     * @return 可查看明文返回 true
     */
    public boolean canViewSensitive() {
        return permissions.contains(SENSITIVE_PERMISSION);
    }
}
