package com.bluewhale.auth.infrastructure.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 资源驱动鉴权开关与快照刷新配置（{@code whale.permission.resource-driven.*}）。
 *
 * <p>默认关闭：关闭时 {@code PermissionInterceptor} 走既有「注解权限码 + 权限码头/DB」路径，
 * 行为与引入资源表前一致；开启后按本地资源快照（{@code sys_resource} 中本服务的启用资源）
 * 与 {@code PathPattern} 判定，快照与 {@code @RequirePermission} 不一致时 fail-closed 返回 403。</p>
 *
 * @author BlueWhale
 */
@Data
@ConfigurationProperties(prefix = "whale.permission.resource-driven")
public class ResourceDrivenProperties {

    /** 是否启用资源驱动判权（默认关闭，按服务灰度开启） */
    private boolean enabled = false;

    /** 本服务名（与 spring.application.name / sys_resource.service_name 一致） */
    private String serviceName = "whale-service-auth";

    /** 快照定时刷新间隔（秒，默认 60；<=0 关闭定时刷新，仅靠事件与广播刷新） */
    private int refreshIntervalSeconds = 60;

    /** 是否启用 Redisson 跨实例刷新广播（默认开启；Redisson 不可用时自动降级为本地刷新） */
    private boolean broadcastEnabled = true;
}
