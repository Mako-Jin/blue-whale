package com.bluewhale.common.security;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 资源驱动判权配置（{@code whale.permission.resource-driven.*}）。
 *
 * <p>默认关闭：关闭时 {@code RequirePermissionInterceptor} 仅按注解权限码 + 权限码头判定；
 * 开启后从 whale-service-auth 拉取本服务的启用资源快照（{@code sys_resource} 编译的
 * {@code PathPattern}），按资源治理状态判定，并与 {@code @RequirePermission} 做一致性校验。</p>
 *
 * @author BlueWhale
 */
@Data
@ConfigurationProperties(prefix = "whale.permission.resource-driven")
public class ResourceDrivenProperties {

    /** 是否启用资源驱动判权（默认关闭，按服务灰度开启） */
    private boolean enabled = false;

    /** 本服务名（与 spring.application.name / sys_resource.service_name 一致；空白时取 spring.application.name） */
    private String serviceName = "";

    /** whale-service-auth 基址（不含路径） */
    private String authUrl = "http://whale-service-auth";

    /** 运行期判权快照端点路径（auth 内网接口） */
    private String snapshotPath = "/auth/v1/internal/resource/snapshot";

    /** 快照定时刷新间隔（秒，默认 60；<=0 关闭定时刷新，仅靠启动加载与广播刷新） */
    private int refreshIntervalSeconds = 60;

    /** 是否订阅 Redisson 跨实例刷新广播（默认开启；Redisson 不可用时自动降级为定时刷新） */
    private boolean broadcastEnabled = true;

    /** 快照拉取连接与读取超时（毫秒） */
    private int timeoutMillis = 1500;
}
