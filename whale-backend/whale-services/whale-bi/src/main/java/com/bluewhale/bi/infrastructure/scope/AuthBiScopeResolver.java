package com.bluewhale.bi.infrastructure.scope;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.scope.BiScopeResolver;
import com.bluewhale.bi.domain.scope.BiUserScope;
import com.bluewhale.common.internaltoken.InternalTokenSupport;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 数据范围解析实现：直连 auth 内网接口，带 TTL 缓存与失败关闭。
 *
 * <p>调用发生在每个带身份的取数请求上，因此三点必须成立：</p>
 * <ul>
 *   <li><strong>缓存</strong>：成功结果按 {@code cache-ttl-seconds} 缓存；失败只做短负缓存
 *       （{@code failure-cache-ttl-seconds}），auth 恢复后能快速回到正常口径；</li>
 *   <li><strong>失败关闭</strong>：任何异常都返回空，由调用方拒绝取数，
 *       绝不因为没有部门数据就放行全量；</li>
 *   <li><strong>身份校验</strong>：响应里的 {@code userId} 与请求不一致视为异常（串号），
 *       同样按不可用处理。</li>
 * </ul>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class AuthBiScopeResolver implements BiScopeResolver {

    /** 数据范围内网路径 */
    private static final String PATH = "/user/v1/internal/{id}/data-scope";

    /** 统一响应体状态码字段 */
    private static final String FIELD_CODE = "code";

    /** 统一响应体数据字段 */
    private static final String FIELD_DATA = "data";

    /** 成功状态码 */
    private static final int CODE_SUCCESS = 0;

    /** 毫秒/秒换算 */
    private static final long MILLIS_PER_SECOND = 1000L;

    /** 服务发现客户端 */
    private final DiscoveryClient discoveryClient;

    /** 配置 */
    private final BiProperties properties;

    /** 内网调用客户端（已挂载内网令牌与租户头拦截器）；延迟到首次调用再构建 */
    private volatile RestClient restClient;

    /** 解析结果缓存：userId → 条目（scope 为 null 表示负缓存） */
    private final Map<Long, CacheEntry> cache = new ConcurrentHashMap<>();

    /**
     * 构造解析器。
     *
     * @param discoveryClient 服务发现客户端
     * @param properties BI 配置
     */
    @Autowired
    public AuthBiScopeResolver(DiscoveryClient discoveryClient, BiProperties properties) {
        this(discoveryClient, properties, null);
    }

    /**
     * 构造解析器（测试可注入自定义客户端，避免走真实网络）。
     *
     * @param discoveryClient 服务发现客户端
     * @param properties BI 配置
     * @param restClient 内网调用客户端，为 null 时延迟按配置构建
     */
    AuthBiScopeResolver(DiscoveryClient discoveryClient, BiProperties properties, RestClient restClient) {
        this.discoveryClient = discoveryClient;
        this.properties = properties;
        this.restClient = restClient;
    }

    @Override
    public Optional<BiUserScope> resolve(Long userId) {
        if (userId == null || userId <= 0) {
            return Optional.empty();
        }
        CacheEntry cached = cache.get(userId);
        if (cached != null && cached.expiresAt > System.currentTimeMillis()) {
            return Optional.ofNullable(cached.scope);
        }
        if (cached != null) {
            cache.remove(userId, cached);
        }
        Optional<BiUserScope> resolved = fetch(userId);
        remember(userId, resolved.orElse(null));
        return resolved;
    }

    /**
     * 请求 auth 并解析响应；任何异常都转成空结果。
     *
     * @param userId 用户 ID
     * @return 数据范围；不可用时为空
     */
    private Optional<BiUserScope> fetch(Long userId) {
        try {
            Map<String, Object> response = client().get()
                    .uri(baseUrl() + PATH, userId)
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
            return parse(userId, response);
        } catch (RuntimeException exception) {
            log.warn("BI 数据范围解析失败，按失败关闭处理: userId={}, error={}", userId, exception.toString());
            return Optional.empty();
        }
    }

    /**
     * 解析统一响应体（包级可见，便于单测覆盖状态码/串号/层级映射）。
     *
     * @param expectedUserId 请求的用户 ID
     * @param response 响应体
     * @return 数据范围；结构不符或串号时为空
     */
    Optional<BiUserScope> parse(Long expectedUserId, Map<String, Object> response) {
        if (response == null) {
            return Optional.empty();
        }
        Object code = response.get(FIELD_CODE);
        if (!(code instanceof Number number) || number.intValue() != CODE_SUCCESS) {
            log.warn("BI 数据范围接口返回失败: userId={}, message={}", expectedUserId, response.get("message"));
            return Optional.empty();
        }
        Object data = response.get(FIELD_DATA);
        if (!(data instanceof Map<?, ?> body)) {
            return Optional.empty();
        }
        Long userId = toLong(body.get("userId"));
        if (userId != null && !userId.equals(expectedUserId)) {
            log.warn("BI 数据范围响应串号: 请求={}, 返回={}", expectedUserId, userId);
            return Optional.empty();
        }
        return Optional.of(BiUserScope.of(expectedUserId, toLong(body.get("deptId")),
                toLongList(body.get("deptIds")), toLevel(body.get("scope"))));
    }

    /**
     * 解析范围层级；未知或缺失一律按本人处理（不放大权限）。
     *
     * @param value 原始值
     * @return 层级
     */
    private BiUserScope.Level toLevel(Object value) {
        if (value == null) {
            return BiUserScope.Level.SELF;
        }
        String text = String.valueOf(value).trim().toUpperCase();
        for (BiUserScope.Level level : BiUserScope.Level.values()) {
            if (level.name().equals(text)) {
                return level;
            }
        }
        return BiUserScope.Level.SELF;
    }

    /**
     * 长整型集合转换。
     *
     * @param value 原始值
     * @return 部门 ID 列表；非数组时为空
     */
    private List<Long> toLongList(Object value) {
        if (!(value instanceof List<?> items)) {
            return List.of();
        }
        List<Long> ids = new ArrayList<>(items.size());
        for (Object item : items) {
            Long id = toLong(item);
            if (id != null) {
                ids.add(id);
            }
        }
        return ids;
    }

    /**
     * 长整型转换。
     *
     * @param value 原始值
     * @return 长整型；无法解析返回 null
     */
    private Long toLong(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number number) {
            return number.longValue();
        }
        String text = String.valueOf(value).trim();
        if (text.isEmpty()) {
            return null;
        }
        try {
            return Long.valueOf(text);
        } catch (NumberFormatException exception) {
            return null;
        }
    }

    /**
     * 写入缓存：成功按正常 TTL，失败按负缓存 TTL。
     *
     * @param userId 用户 ID
     * @param scope 数据范围；null 表示本次解析失败
     */
    private void remember(Long userId, BiUserScope scope) {
        long ttlSeconds = scope == null
                ? properties.getScope().getFailureCacheTtlSeconds()
                : properties.getScope().getCacheTtlSeconds();
        if (ttlSeconds <= 0) {
            return;
        }
        if (cache.size() >= properties.getScope().getCacheMaxEntries()) {
            cache.entrySet().removeIf(entry -> entry.getValue().expiresAt <= System.currentTimeMillis());
            if (cache.size() >= properties.getScope().getCacheMaxEntries()) {
                // 仍超出上限：宁可少缓存，也不让缓存无界增长
                return;
            }
        }
        cache.put(userId, new CacheEntry(scope, System.currentTimeMillis() + ttlSeconds * MILLIS_PER_SECOND));
    }

    /**
     * 解析 auth 服务地址。
     *
     * @return 实例地址
     */
    private String baseUrl() {
        String configured = properties.getScope().getAuthBaseUrl();
        if (configured != null && !configured.isBlank()) {
            return configured.trim().replaceAll("/+$", "");
        }
        String serviceName = properties.getScope().getAuthServiceName();
        List<ServiceInstance> instances = discoveryClient.getInstances(serviceName);
        if (instances.isEmpty()) {
            throw new IllegalStateException("数据范围服务不可用：" + serviceName);
        }
        return instances.getFirst().getUri().toString();
    }

    /**
     * 按配置构建带超时的内网客户端。
     *
     * <p>刻意延迟到首次调用：{@code InternalTokenSupport} 的配置实例由自动配置的 Bean
     * 在上下文启动时回填，若在构造函数里构建客户端，可能拿到尚未回填的默认空令牌，
     * 之后所有出站内网调用都会 403。</p>
     *
     * @return 客户端
     */
    private RestClient client() {
        RestClient current = restClient;
        if (current == null) {
            synchronized (this) {
                if (restClient == null) {
                    SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
                    factory.setConnectTimeout(properties.getIntegration().getConnectTimeoutMs());
                    factory.setReadTimeout(properties.getIntegration().getReadTimeoutMs());
                    restClient = InternalTokenSupport.builder().requestFactory(factory).build();
                }
                current = restClient;
            }
        }
        return current;
    }

    /**
     * 缓存条目。
     */
    private static final class CacheEntry {

        /** 数据范围；null 表示解析失败 */
        private final BiUserScope scope;

        /** 过期时间戳（毫秒） */
        private final long expiresAt;

        /**
         * 构造条目。
         *
         * @param scope 数据范围，可为 null
         * @param expiresAt 过期时间戳
         */
        private CacheEntry(BiUserScope scope, long expiresAt) {
            this.scope = scope;
            this.expiresAt = expiresAt;
        }
    }
}
