package com.bluewhale.auth.sdk.annotation;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * 权限校验注解占位
 * 可用于标记需要特定权限才能访问的接口或方法
 *
 * <p>接口权限的唯一真源已迁至 {@code sys_resource} / {@code sys_resource_permission}
 * 资源清单，由资源驱动快照在运行期判权。本注解仅在注解退场期作为兜底与一致性哨兵保留，
 * 禁止新增使用；已退场服务不得再引入（CI 门禁
 * {@code scripts/security/check-require-permission-retirement.py} 阻断）。
 *
 * @author BlueWhale
 * @deprecated 改用资源清单登记接口权限，本注解按服务分批退场，
 *     见 docs/plans/2026-12-17-permission-resource-registry.md
 */
@Deprecated(since = "2026-12-18")
@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
public @interface RequirePermission {

    /**
     * 权限标识
     */
    String value() default "";

    /**
     * 是否需要登录
     */
    boolean requireLogin() default true;
}
