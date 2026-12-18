package com.bluewhale.auth.infrastructure.doc;

import com.bluewhale.auth.application.port.OpenApiDocFetcher;
import com.bluewhale.auth.infrastructure.config.ApiDocAggregateProperties;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * OpenAPI 文档拉取器实现：按服务名解析实例地址并拉取 {@code /v3/api-docs}，带短时缓存。
 *
 * <p>地址解析优先级：{@code whale.api-doc.aggregate.base-urls.<service>} 显式覆盖 →
 * 本服务走 {@code http://127.0.0.1:{server.port}}（避免本地/单机未注册 Nacos 时取不到自己）→
 * {@link DiscoveryClient} 实例列表第一个。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class DiscoveryOpenApiDocFetcher implements OpenApiDocFetcher {

    /** 目标服务文档端点 */
    private static final String API_DOCS_PATH = "/v3/api-docs";

    private final DiscoveryClient discoveryClient;
    private final ApiDocAggregateProperties properties;
    private final RestClient restClient;
    private final String localServiceName;
    private final String localServerPort;
    private final Map<String, CachedDoc> cache = new ConcurrentHashMap<>();

    /**
     * 按配置构建拉取器（Spring 注入用）
     *
     * @param discoveryClient 服务发现客户端
     * @param properties 聚合配置
     * @param localServiceName 本服务名
     * @param localServerPort 本服务端口
     */
    @Autowired
    public DiscoveryOpenApiDocFetcher(DiscoveryClient discoveryClient, ApiDocAggregateProperties properties,
                                      @Value("${spring.application.name:whale-service-auth}") String localServiceName,
                                      @Value("${server.port:8081}") String localServerPort) {
        this(discoveryClient, properties, buildRestClient(properties), localServiceName, localServerPort);
    }

    /**
     * 构造拉取器（可注入 RestClient，供单测替换）
     *
     * @param discoveryClient 服务发现客户端
     * @param properties 聚合配置
     * @param restClient 出站客户端
     * @param localServiceName 本服务名
     * @param localServerPort 本服务端口
     */
    DiscoveryOpenApiDocFetcher(DiscoveryClient discoveryClient, ApiDocAggregateProperties properties,
                               RestClient restClient, String localServiceName, String localServerPort) {
        this.discoveryClient = discoveryClient;
        this.properties = properties;
        this.restClient = restClient;
        this.localServiceName = localServiceName;
        this.localServerPort = localServerPort;
    }

    /**
     * 构建带超时的出站客户端
     *
     * @param properties 聚合配置
     * @return RestClient
     */
    private static RestClient buildRestClient(ApiDocAggregateProperties properties) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        int timeout = Math.max(100, properties.getTimeoutMillis());
        factory.setConnectTimeout(timeout);
        factory.setReadTimeout(timeout);
        return RestClient.builder().requestFactory(factory).build();
    }

    /**
     * 拉取指定服务的 OpenAPI 文档
     *
     * @param serviceName 服务名
     * @return OpenAPI 文档根对象
     */
    @Override
    public Map<String, Object> fetch(String serviceName) {
        if (!properties.isEnabled()) {
            throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "auth.resource.openapi-aggregate-disabled",
                    "接口文档聚合未启用");
        }
        CachedDoc cached = cache.get(serviceName);
        long now = System.currentTimeMillis();
        if (cached != null && properties.getCacheSeconds() > 0
                && now - cached.fetchedAt() < properties.getCacheSeconds() * 1000L) {
            return cached.document();
        }
        String baseUrl = resolveBaseUrl(serviceName);
        Map<String, Object> document;
        try {
            document = restClient.get()
                    .uri(baseUrl + API_DOCS_PATH)
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
        } catch (RestClientException e) {
            log.warn("拉取服务接口文档失败: service={}, baseUrl={}", serviceName, baseUrl, e);
            throw new BizException(ErrorCode.SYSTEM_ERROR.getCode(), "auth.resource.openapi-fetch-failed",
                    "拉取服务接口文档失败：" + serviceName);
        }
        if (document == null || document.isEmpty()) {
            throw new BizException(ErrorCode.SYSTEM_ERROR.getCode(), "auth.resource.openapi-empty",
                    "服务未返回接口文档：" + serviceName);
        }
        if (properties.getCacheSeconds() > 0) {
            cache.put(serviceName, new CachedDoc(document, now));
        }
        return document;
    }

    /**
     * 解析服务基地址（显式覆盖 → 本服务本地端口 → 服务发现实例）
     *
     * @param serviceName 服务名
     * @return 基地址（不带末尾斜杠）
     */
    private String resolveBaseUrl(String serviceName) {
        String configured = properties.getBaseUrls().get(serviceName);
        if (StringUtils.hasText(configured)) {
            return trimTrailingSlash(configured.trim());
        }
        if (serviceName.equals(localServiceName)) {
            return "http://127.0.0.1:" + localServerPort;
        }
        List<ServiceInstance> instances = discoveryClient.getInstances(serviceName);
        if (instances == null || instances.isEmpty()) {
            throw new BizException(ErrorCode.NOT_FOUND.getCode(), "auth.resource.openapi-service-unavailable",
                    "服务不可达或未注册：" + serviceName);
        }
        return trimTrailingSlash(instances.get(0).getUri().toString());
    }

    /**
     * 去掉地址末尾斜杠，避免拼出 {@code //v3/api-docs}
     *
     * @param value 地址
     * @return 处理后的地址
     */
    private static String trimTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }

    /**
     * 缓存条目
     *
     * @param document 原始文档
     * @param fetchedAt 拉取时间戳（毫秒）
     */
    private record CachedDoc(Map<String, Object> document, long fetchedAt) {
    }
}
