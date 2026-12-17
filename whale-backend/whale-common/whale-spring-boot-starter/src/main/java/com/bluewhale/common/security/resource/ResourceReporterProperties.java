package com.bluewhale.common.security.resource;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 接口资源启动上报配置（{@code whale.resource.report.*}）。
 *
 * <p>默认关闭：按服务灰度开启。上报是「尽力而为」的清单对账——异步执行、失败退避重试后只记
 * WARN，不阻塞启动、不影响业务；资源真源始终是构建期清单（Flyway 资源种子）。</p>
 *
 * @author BlueWhale
 */
@Data
@ConfigurationProperties(prefix = "whale.resource.report")
public class ResourceReporterProperties {

    /** 是否开启启动上报（默认关闭，按服务显式开启） */
    private boolean enabled = false;

    /** whale-service-auth 基址（不含路径） */
    private String url = "http://whale-service-auth";

    /** 上报端点路径（auth 内网接口） */
    private String reportPath = "/auth/v1/internal/resource/report";

    /** 单次请求连接与读取超时（毫秒） */
    private int timeoutMillis = 1500;

    /** 最大尝试次数（含首次） */
    private int maxAttempts = 3;

    /** 首次退避毫秒数（之后指数翻倍） */
    private long initialBackoffMillis = 2000L;
}
