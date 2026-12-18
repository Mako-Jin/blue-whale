package com.bluewhale.auth.infrastructure.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 接口文档聚合配置（{@code whale.api-doc.aggregate.*}）。
 *
 * <p>聚合接口按服务名拉取各服务 {@code /v3/api-docs}：优先使用 {@code base-urls} 显式地址，
 * 其次本服务走 {@code http://127.0.0.1:{server.port}}，其余走服务发现实例地址。</p>
 *
 * @author BlueWhale
 */
@Data
@ConfigurationProperties(prefix = "whale.api-doc.aggregate")
public class ApiDocAggregateProperties {

    /** 是否启用接口文档聚合（默认开启） */
    private boolean enabled = true;

    /** 拉取单个服务文档的连接与读取超时（毫秒） */
    private int timeoutMillis = 3000;

    /** 原始文档缓存时长（秒，默认 30；<=0 关闭缓存） */
    private int cacheSeconds = 30;

    /** 服务名 → 基址覆盖（如内网直连地址；未配置时按服务发现解析） */
    private Map<String, String> baseUrls = new LinkedHashMap<>();
}
