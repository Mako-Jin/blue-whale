package com.bluewhale.crm.common.infrastructure;

import com.bluewhale.common.internaltoken.InternalTokenSupport;
import com.bluewhale.crm.common.CrmDataScope;
import com.bluewhale.crm.common.DataScopeResolver;
import com.bluewhale.crm.config.CrmDataScopeProperties;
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
 * 数据范围解析实现：直连 auth 内网接口，带 TTL 缓存与失败降级。
 *
 * <p>调用发生在每个带身份的请求上，因此三点必须成立：</p>
 * <ul>
 *   <li><strong>缓存</strong>：成功结果按 {@code cache-ttl-seconds} 缓存；失败结果只做短负缓存
 *       （{@code failure-cache-ttl-seconds}），auth 恢复后能快速回到正常口径；</li>
 *   <li><strong>失败关闭</strong>：任何异常都返回空，由调用方降级为「仅本人」，
 *       绝不因为没有部门数据就放行全量；</li>
 *   <li><strong>身份校验</strong>：响应里的 {@code userId} 与请求不一致视为异常（串号），
 *       同样按不可用处理。</li>
 * </ul>
 *
 * <p>服务地址走注册中心而不是写死：CRM 与 auth 同时扩缩容时，固定 baseUrl 会打到已下线的实例。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class AuthDataScopeResolver implements DataScopeResolver {

    /** auth 服务名 */
    private static final String SERVICE_NAME = "whale-service-auth";

    /** 数据范围内网路径 */
    private static final String PATH = "/user/v1/internal/{id}/data-scope";

    /** 统一响应体状态码字段 */
    private static final String FIELD_CODE = "code";

    /** 统一响应体数据字段 */
    private static final String FIELD_DATA = "data";

    /** 成功状态码 */
    private static final int CODE_SUCCESS = 0;

    /** 服务发现客户端 */
    private final DiscoveryClient discoveryClient;

    /** 解析配置 */
    private final CrmDataScopeProperties properties;

    /** 内网调用客户端（已挂载内网令牌与租户头拦截器）；延迟到首次调用再构建 */
    private volatile RestClient restClient;

    /** 解析结果缓存：userId → 条目（scope 为 null 表示负缓存） */
    private final Map<Long, CacheEntry> cache = new ConcurrentHashMap<>();

    /**
     * 构造解析器。
     *
     * @param discoveryClient 服务发现客户端
     * @param properties 解析配置
     */
    @Autowired
    public AuthDataScopeResolver(DiscoveryClient discoveryClient, CrmDataScopeProperties properties) {
        this(discoveryClient, properties, null);
    }

    /**
     * 构造解析器（测试可注入自定义客户端，避免走真实网络）。
     *
     * @param discoveryClient 服务发现客户端
     * @param properties 解析配置
     * @param restClient 内网调用客户端，为 null 时延迟按配置构建
     */
    AuthDataScopeResolver(DiscoveryClient discoveryClient, CrmDataScopeProperties properties, RestClient restClient) {
        this.discoveryClient = discoveryClient;
        this.properties = properties;
        this.restClient = restClient;
    }

    /**
     * 按配置构建带超时的内网客户端。
     *
     * <p>刻意延迟到首次调用：{@code InternalTokenSupport} 的配置实例由自动配置的 Bean
     * 在上下文启动时回填，若在构造函数里构建客户端，可能拿到尚未回填的默认空令牌，
     * 之后所有出站内网调用都会 403。首次调用发生在启动之后，此时配置必定已就绪。</p>
     *
     * @return 客户端
     */
    private RestClient client() {
        RestClient current = restClient;
        if (current == null) {
            synchronized (this) {
                if (restClient == null) {
                    SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
                    factory.setConnectTimeout(properties.getConnectTimeoutMillis());
                    factory.setReadTimeout(properties.getReadTimeoutMillis());
                    restClient = InternalTokenSupport.builder().requestFactory(factory).build();
                }
                current = restClient;
            }
        }
        return current;
    }

    @Override
    public Optional<CrmDataScope> resolve(Long userId) {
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
        Optional<CrmDataScope> resolved = fetch(userId);
        remember(userId, resolved.orElse(null));
        return resolved;
    }

    /**
     * 请求 auth 并解析响应；任何异常都转成空结果。
     *
     * @param userId 用户 ID
     * @return 数据范围；不可用时为空
     */
    private Optional<CrmDataScope> fetch(Long userId) {
        try {
            Map<String, Object> response = client().get()
                    .uri(baseUrl() + PATH, userId)
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
            return parse(userId, response);
        } catch (RuntimeException exception) {
            log.warn("数据范围解析失败，降级为本人范围: userId={}, error={}", userId, exception.toString());
            return Optional.empty();
        }
    }

    /**
     * 解析统一响应体。
     *
     * @param expectedUserId 请求的用户 ID
     * @param response 响应体
     * @return 数据范围；结构不符或串号时为空
     */
    private Optional<CrmDataScope> parse(Long expectedUserId, Map<String, Object> response) {
        if (response == null) {
            return Optional.empty();
        }
        Object code = response.get(FIELD_CODE);
        if (!(code instanceof Number number) || number.intValue() != CODE_SUCCESS) {
            log.warn("数据范围接口返回失败: userId={}, message={}", expectedUserId, response.get("message"));
            return Optional.empty();
        }
        Object data = response.get(FIELD_DATA);
        if (!(data instanceof Map<?, ?> body)) {
            return Optional.empty();
        }
        Long userId = toLong(body.get("userId"));
        if (userId != null && !userId.equals(expectedUserId)) {
            log.warn("数据范围响应串号: 请求={}, 返回={}", expectedUserId, userId);
            return Optional.empty();
        }
        return Optional.of(CrmDataScope.of(expectedUserId, toLong(body.get("deptId")),
                toLongList(body.get("deptIds")), toLevel(body.get("scope"))));
    }

    /**
     * 解析范围层级；未知或缺失一律按本人处理（不放大权限）。
     *
     * @param value 原始值
     * @return 层级
     */
    private CrmDataScope.Level toLevel(Object value) {
        if (value == null) {
            return CrmDataScope.Level.SELF;
        }
        String text = String.valueOf(value).trim().toUpperCase();
        for (CrmDataScope.Level level : CrmDataScope.Level.values()) {
            if (level.name().equals(text)) {
                return level;
            }
        }
        return CrmDataScope.Level.SELF;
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
    private void remember(Long userId, CrmDataScope scope) {
        long ttlSeconds = scope == null ? properties.getFailureCacheTtlSeconds() : properties.getCacheTtlSeconds();
        if (ttlSeconds <= 0) {
            return;
        }
        if (cache.size() >= properties.getCacheMaxEntries()) {
            cache.entrySet().removeIf(entry -> entry.getValue().expiresAt <= System.currentTimeMillis());
            if (cache.size() >= properties.getCacheMaxEntries()) {
                // 仍超出上限：宁可少缓存，也不让缓存无界增长
                return;
            }
        }
        cache.put(userId, new CacheEntry(scope, System.currentTimeMillis() + ttlSeconds * 1000L));
    }

    /**
     * 解析 auth 服务地址。
     *
     * @return 实例地址
     */
    private String baseUrl() {
        List<ServiceInstance> instances = discoveryClient.getInstances(SERVICE_NAME);
        if (instances.isEmpty()) {
            throw new IllegalStateException("数据范围服务不可用：" + SERVICE_NAME);
        }
        return instances.getFirst().getUri().toString();
    }

    /**
     * 缓存条目。
     */
    private static final class CacheEntry {

        /** 数据范围；null 表示解析失败 */
        private final CrmDataScope scope;

        /** 过期时间戳（毫秒） */
        private final long expiresAt;

        /**
         * 构造条目。
         *
         * @param scope 数据范围，可为 null
         * @param expiresAt 过期时间戳
         */
        private CacheEntry(CrmDataScope scope, long expiresAt) {
            this.scope = scope;
            this.expiresAt = expiresAt;
        }
    }
}
