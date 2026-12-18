package com.bluewhale.common.security.abac;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 数据策略（ABAC）运行期配置（{@code whale.abac.*}）。
 *
 * <p>默认关闭：关闭时不装配对象级判权切面，{@code @DataResource} 仅作为构建期资源登记元数据。
 * 开启后启动加载并定时/广播刷新本服务生效的数据策略快照（auth 内网下发），
 * 服务方法切面按「资源键 + 动作 + 主体」做对象级判权（DENY 优先、默认拒绝）。</p>
 *
 * @author BlueWhale
 */
@Data
@ConfigurationProperties(prefix = "whale.abac")
public class AbacProperties {

    /** 是否启用数据策略对象级判权（默认关闭，按服务灰度开启） */
    private boolean enabled = false;

    /** 本服务名（与 spring.application.name / sys_resource.service_name 一致；空白时取 spring.application.name） */
    private String serviceName = "";

    /** whale-service-auth 基址（不含路径） */
    private String authUrl = "http://whale-service-auth";

    /** 数据策略快照端点路径（auth 内网接口） */
    private String snapshotPath = "/auth/v1/internal/abac/snapshot";

    /** 快照定时刷新间隔（秒，默认 60；<=0 关闭定时刷新，仅靠启动加载与广播刷新） */
    private int refreshIntervalSeconds = 60;

    /** 是否订阅 Redisson 跨实例刷新广播（默认开启；Redisson 不可用时自动降级为定时刷新） */
    private boolean broadcastEnabled = true;

    /** 快照拉取连接与读取超时（毫秒） */
    private int timeoutMillis = 1500;
}
