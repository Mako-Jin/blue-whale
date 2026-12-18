package com.bluewhale.common.security.resource;

import com.bluewhale.common.security.ResourceDrivenProperties;
import com.bluewhale.common.internaltoken.InternalTokenSupport;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import lombok.extern.slf4j.Slf4j;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.core.env.Environment;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 接口文档两态过滤（通用 starter 版，B1 试点服务）：按生效文档模式裁剪本服务 {@code /v3/api-docs}。
 *
 * <p>口径与 whale-service-auth 侧一致：</p>
 * <ul>
 *   <li>{@code ALL}：不做裁剪，内部联调可见全部接口；</li>
 *   <li>{@code EXTERNAL_ONLY}：只保留本服务资源快照中 {@code visibility=EXTERNAL} 的 API 资源，
 *       未登记/内部接口一律隐藏（fail-closed）；</li>
 *   <li>文档模式来自 auth 内网接口 {@code GET /auth/v1/internal/resource/doc-setting}，本地缓存 60s；
 *       拉取失败时按部署环境回落（prod 或 {@code whale.api-doc.external-only=true} → EXTERNAL_ONLY，
 *       其余 → ALL），保证联调环境契约生成不依赖 auth 在线。</li>
 * </ul>
 *
 * @author BlueWhale
 */
@Slf4j
public class ApiDocVisibilityCustomizer implements OpenApiCustomizer {

    /** auth 文档设置内网接口路径 */
    public static final String DOC_SETTING_PATH = "/auth/v1/internal/resource/doc-setting";

    /** 文档模式：展示全部 */
    private static final String MODE_ALL = "ALL";

    /** 文档模式：仅对外 */
    private static final String MODE_EXTERNAL_ONLY = "EXTERNAL_ONLY";

    /** 生产环境标识 */
    private static final String PROD_PROFILE = "prod";

    /** 正式环境只出对外接口的显式开关 */
    private static final String EXTERNAL_ONLY_PROPERTY = "whale.api-doc.external-only";

    /** 文档模式缓存时长（毫秒） */
    private static final long DOC_MODE_CACHE_MILLIS = 60_000L;

    private final ResourceSnapshotHolder snapshotHolder;
    private final Environment environment;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final String serviceName;

    /** 最近一次成功拉取到的生效模式 */
    private volatile String cachedEffectiveMode;

    /** 最近一次拉取时间（毫秒时间戳） */
    private volatile long lastFetchAt;

    /**
     * 构造文档两态过滤器（自建带内网令牌的 RestClient）
     *
     * @param snapshotHolder 资源快照持有者
     * @param properties 资源驱动配置（复用 auth 基址与超时）
     * @param environment 环境
     * @param objectMapper Jackson 序列化器
     * @param serviceName 本服务名
     */
    public ApiDocVisibilityCustomizer(ResourceSnapshotHolder snapshotHolder, ResourceDrivenProperties properties,
                                      Environment environment, ObjectMapper objectMapper, String serviceName) {
        this(snapshotHolder, environment, buildRestClient(properties), objectMapper, serviceName);
    }

    /**
     * 构造文档两态过滤器（可注入 RestClient，供单测替换）
     *
     * @param snapshotHolder 资源快照持有者
     * @param environment 环境
     * @param restClient 出站客户端
     * @param objectMapper Jackson 序列化器
     * @param serviceName 本服务名
     */
    ApiDocVisibilityCustomizer(ResourceSnapshotHolder snapshotHolder, Environment environment, RestClient restClient,
                               ObjectMapper objectMapper, String serviceName) {
        this.snapshotHolder = snapshotHolder;
        this.environment = environment;
        this.restClient = restClient;
        this.objectMapper = objectMapper;
        this.serviceName = serviceName;
    }

    /**
     * 构造带内网令牌与超时的出站客户端
     *
     * @param properties 资源驱动配置
     * @return RestClient
     */
    private static RestClient buildRestClient(ResourceDrivenProperties properties) {
        Duration timeout = Duration.ofMillis(Math.max(100, properties.getTimeoutMillis()));
        HttpClient httpClient = HttpClient.newBuilder().connectTimeout(timeout).build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(timeout);
        return InternalTokenSupport.builder()
                .baseUrl(properties.getAuthUrl())
                .requestFactory(requestFactory)
                .build();
    }

    @Override
    public void customise(OpenAPI openApi) {
        if (openApi == null || openApi.getPaths() == null || openApi.getPaths().isEmpty()) {
            return;
        }
        String effective = effectiveDocMode();
        if (MODE_ALL.equals(effective)) {
            return;
        }
        Set<String> externalEndpoints;
        try {
            externalEndpoints = externalEndpointKeys();
        } catch (RuntimeException e) {
            log.warn("接口文档裁剪失败（fail-closed 清空文档路径）: service={}", serviceName, e);
            openApi.getPaths().clear();
            return;
        }
        int removed = 0;
        Iterator<Map.Entry<String, PathItem>> pathIt = openApi.getPaths().entrySet().iterator();
        while (pathIt.hasNext()) {
            Map.Entry<String, PathItem> entry = pathIt.next();
            String path = entry.getKey();
            PathItem pathItem = entry.getValue();
            if (pathItem == null) {
                pathIt.remove();
                continue;
            }
            Map<PathItem.HttpMethod, Operation> operations = pathItem.readOperationsMap();
            for (PathItem.HttpMethod method : Set.copyOf(operations.keySet())) {
                if (!externalEndpoints.contains(endpointKey(method.name(), path))) {
                    clearOperation(pathItem, method);
                    removed++;
                }
            }
            if (pathItem.readOperationsMap().isEmpty()) {
                pathIt.remove();
            }
        }
        log.debug("接口文档两态裁剪完成: service={}, effectiveMode={}, removedOperations={}",
                serviceName, effective, removed);
    }

    /**
     * 计算生效文档模式：auth 设置优先（缓存 60s），拉取失败按部署环境回落
     *
     * @return {@code EXTERNAL_ONLY} 或 {@code ALL}
     */
    String effectiveDocMode() {
        long now = System.currentTimeMillis();
        String cached = cachedEffectiveMode;
        if (cached != null && now - lastFetchAt < DOC_MODE_CACHE_MILLIS) {
            return cached;
        }
        String fetched = fetchEffectiveMode();
        if (fetched != null) {
            cachedEffectiveMode = fetched;
            lastFetchAt = now;
            return fetched;
        }
        return fallbackMode();
    }

    /**
     * 从 auth 内网接口拉取当前生效文档模式
     *
     * @return 生效模式；失败返回 {@code null}
     */
    private String fetchEffectiveMode() {
        try {
            String body = restClient.get()
                    .uri(DOC_SETTING_PATH)
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(String.class);
            if (!StringUtils.hasText(body)) {
                return null;
            }
            JsonNode root = objectMapper.readTree(body);
            if (root == null || root.path("code").asInt(-1) != 0) {
                return null;
            }
            String effective = root.path("data").path("effectiveMode").asText("");
            if (MODE_ALL.equals(effective) || MODE_EXTERNAL_ONLY.equals(effective)) {
                return effective;
            }
            return null;
        } catch (RuntimeException e) {
            log.debug("拉取接口文档模式失败，按部署环境回落: {}", e.getMessage());
            return null;
        }
    }

    /**
     * 按部署环境回落文档模式：prod 或显式开关 → EXTERNAL_ONLY，其余 → ALL
     *
     * @return 生效模式
     */
    private String fallbackMode() {
        for (String profile : environment.getActiveProfiles()) {
            if (PROD_PROFILE.equalsIgnoreCase(profile)) {
                return MODE_EXTERNAL_ONLY;
            }
        }
        Boolean externalOnly = environment.getProperty(EXTERNAL_ONLY_PROPERTY, Boolean.class);
        return Boolean.TRUE.equals(externalOnly) ? MODE_EXTERNAL_ONLY : MODE_ALL;
    }

    /**
     * 查询本服务允许对外展示的接口键集合（快照中 visibility=EXTERNAL 的 API 资源）
     *
     * @return {@code METHOD + 空格 + 归一化路径} 集合
     */
    private Set<String> externalEndpointKeys() {
        if (!snapshotHolder.isLoaded()) {
            snapshotHolder.reload();
        }
        if (!snapshotHolder.isLoaded()) {
            throw new IllegalStateException("资源快照未加载，无法确认对外可见接口集合");
        }
        Set<String> external = new HashSet<>();
        for (ResourceRule rule : snapshotHolder.rules()) {
            if (!"EXTERNAL".equals(rule.visibility()) || !StringUtils.hasText(rule.httpMethod())
                    || !StringUtils.hasText(rule.pathPattern())) {
                continue;
            }
            external.add(endpointKey(rule.httpMethod(), rule.pathPattern()));
        }
        return external;
    }

    /**
     * 构造接口匹配键：统一大写方法与归一化路径
     *
     * @param method HTTP 方法
     * @param path 路径（文档路径或资源路径模板）
     * @return 匹配键
     */
    private static String endpointKey(String method, String path) {
        return method.toUpperCase(Locale.ROOT) + " " + normalizePath(path);
    }

    /**
     * 归一化路径：把未展开的版本占位 {@code v{version}} 视为 {@code v1}，并去掉末尾多余斜杠
     *
     * @param path 原始路径
     * @return 归一化路径
     */
    static String normalizePath(String path) {
        if (path == null) {
            return "";
        }
        String normalized = path.replace("v{version}", "v1");
        if (normalized.length() > 1 && normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        return normalized;
    }

    /**
     * 移除 PathItem 上的指定方法操作
     *
     * @param pathItem 路径项
     * @param method HTTP 方法
     */
    private static void clearOperation(PathItem pathItem, PathItem.HttpMethod method) {
        switch (method) {
            case GET -> pathItem.setGet(null);
            case PUT -> pathItem.setPut(null);
            case POST -> pathItem.setPost(null);
            case DELETE -> pathItem.setDelete(null);
            case OPTIONS -> pathItem.setOptions(null);
            case HEAD -> pathItem.setHead(null);
            case PATCH -> pathItem.setPatch(null);
            case TRACE -> pathItem.setTrace(null);
            default -> {
            }
        }
    }
}
