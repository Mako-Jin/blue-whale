package com.bluewhale.common.security.abac;

import java.util.Locale;

/**
 * 数据策略规则（ABAC-M1，由 auth 下发的策略快照编译而成）。
 *
 * <p>匹配口径：资源模式支持 {@code *}（全部）、尾部 {@code *} 前缀匹配（{@code data:crm:*}）与精确匹配；
 * 动作支持 {@code *} 与忽略大小写精确匹配；主体按 {@code subjectType} 区分：
 * {@code USER}（用户 ID）、{@code ROLE}（角色编码）、{@code DEPT}（部门 ID）、{@code ALL}（任意已登录主体）；
 * 主体值 {@code *} 匹配该类型下任意主体。</p>
 *
 * @param policyCode 策略编码
 * @param resourcePattern 数据资源模式
 * @param action 动作（READ / UPDATE / EXPORT / DELETE / *）
 * @param subjectType 主体类型（USER / ROLE / DEPT / ALL）
 * @param subjectValue 主体值
 * @param effect 效果（ALLOW / DENY）
 * @param priority 优先级（数字小者优先）
 * @param conditionJson 附加条件 JSON（M2/M3 使用，可空）
 * @author BlueWhale
 */
public record AbacPolicyRule(String policyCode, String resourcePattern, String action, String subjectType,
                             String subjectValue, String effect, int priority, String conditionJson) {

    /** 效果：允许 */
    public static final String EFFECT_ALLOW = "ALLOW";
    /** 效果：拒绝（优先于允许） */
    public static final String EFFECT_DENY = "DENY";
    /** 主体类型：用户 */
    public static final String SUBJECT_USER = "USER";
    /** 主体类型：角色 */
    public static final String SUBJECT_ROLE = "ROLE";
    /** 主体类型：部门 */
    public static final String SUBJECT_DEPT = "DEPT";
    /** 主体类型：任意已登录主体 */
    public static final String SUBJECT_ALL = "ALL";

    /**
     * 是否拒绝型策略
     *
     * @return DENY 返回 {@code true}
     */
    public boolean isDeny() {
        return EFFECT_DENY.equalsIgnoreCase(effect);
    }

    /**
     * 判断规则是否命中资源键 + 动作 + 主体
     *
     * @param resourceKey 数据资源键（如 {@code data:crm:customer}）
     * @param targetAction 动作（如 READ）
     * @param user 主体上下文
     * @return 命中返回 {@code true}
     */
    public boolean matches(String resourceKey, String targetAction, AbacUserContext user) {
        return matchesPattern(resourcePattern, resourceKey) && matchesAction(targetAction)
                && matchesSubject(user);
    }

    /**
     * 资源模式匹配：{@code *} / 尾部 {@code *} 前缀 / 精确
     *
     * @param pattern 模式
     * @param value 资源键
     * @return 命中返回 {@code true}
     */
    static boolean matchesPattern(String pattern, String value) {
        if (pattern == null || value == null) {
            return false;
        }
        String trimmed = pattern.trim();
        if (trimmed.isEmpty()) {
            return false;
        }
        if ("*".equals(trimmed)) {
            return true;
        }
        if (trimmed.endsWith("*")) {
            return value.startsWith(trimmed.substring(0, trimmed.length() - 1));
        }
        return trimmed.equals(value);
    }

    /**
     * 动作匹配：{@code *} 或忽略大小写精确匹配
     *
     * @param targetAction 目标动作
     * @return 命中返回 {@code true}
     */
    private boolean matchesAction(String targetAction) {
        if (action == null || targetAction == null) {
            return false;
        }
        String pattern = action.trim();
        return "*".equals(pattern) || pattern.equalsIgnoreCase(targetAction.trim());
    }

    /**
     * 主体匹配
     *
     * @param user 主体上下文
     * @return 命中返回 {@code true}
     */
    private boolean matchesSubject(AbacUserContext user) {
        if (user == null || subjectType == null) {
            return false;
        }
        String type = subjectType.trim().toUpperCase(Locale.ROOT);
        String value = subjectValue == null ? "" : subjectValue.trim();
        switch (type) {
            case SUBJECT_USER:
                return user.authenticated() && ("*".equals(value) || value.equals(user.userId()));
            case SUBJECT_ROLE:
                return "*".equals(value) ? !user.roles().isEmpty() : user.hasRole(value);
            case SUBJECT_DEPT:
                return user.deptId() != null && ("*".equals(value) || value.equals(user.deptId()));
            case SUBJECT_ALL:
                return user.authenticated();
            default:
                return false;
        }
    }
}
