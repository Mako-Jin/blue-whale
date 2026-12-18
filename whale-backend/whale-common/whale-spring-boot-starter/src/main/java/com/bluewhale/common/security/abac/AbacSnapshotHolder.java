package com.bluewhale.common.security.abac;

import com.bluewhale.common.internaltoken.InternalTokenSupport;
import com.bluewhale.common.security.SnapshotBroadcast;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;

/**
 * 本地数据策略快照（ABAC-M1 对象级判权）。
 *
 * <p>快照来源：whale-service-auth 内网接口 {@code GET /auth/v1/internal/abac/snapshot?serviceName=}
 * 下发的本服务生效策略（已按本服务登记的数据资源裁剪）。刷新路径：① 应用就绪后预加载并启动
 * 定时刷新（默认 60s）；② 订阅 Redisson RTopic {@code auth:abac-policy:refresh}，策略变更后重拉；
 * ③ 首次命中且从未加载成功时按最小重试间隔懒加载。</p>
 *
 * <p>拉取失败保留旧快照并记 WARN；从未加载成功时 {@link #isLoaded()} 为 {@code false}，
 * 由 {@link AbacDecider} 按默认拒绝处理（对象级 fail-closed）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
public class AbacSnapshotHolder {

    /** 跨实例刷新广播主题（与 auth 侧 AbacPolicyBroadcaster 保持一致） */
    public static final String TOPIC_NAME = "auth:abac-policy:refresh";

    /** 广播消息前缀（v1|REFRESH|{instanceId}） */
    private static final String MESSAGE_PREFIX = "v1|REFRESH|";

    /** 失败后懒加载的最小重试间隔（毫秒） */
    private static final long MIN_RETRY_INTERVAL_MILLIS = 2000L;

    private final AbacProperties properties;
    private final Environment environment;
    private final SnapshotBroadcast broadcast;
    private final RestClient restClient;
    private final Supplier<ObjectMapper> objectMapperSupplier;

    private final String instanceId = UUID.randomUUID().toString().replace("-", "");

    /** 当前快照（不可变列表，整体替换） */
    private volatile List<AbacPolicyRule> rules = List.of();

    /** 是否已成功加载过 */
    private volatile boolean loaded;

    /** 上次拉取尝试时间（毫秒时间戳） */
    private volatile long lastAttemptAt;

    private SnapshotBroadcast.Handle subscription;
    private ScheduledExecutorService scheduler;

    /**
     * 构造快照持有者（自建带内网令牌、带超时的 RestClient）
     *
     * @param properties 数据策略配置
     * @param environment 环境（缺省服务名取 spring.application.name）
     * @param broadcast 广播订阅实现（可空，未引入 Redisson 时为 null）
     * @param objectMapperProvider Jackson 序列化器（延迟解析，避免与 JsonMapper 定制器循环依赖）
     */
    public AbacSnapshotHolder(AbacProperties properties, Environment environment,
                              SnapshotBroadcast broadcast, ObjectProvider<ObjectMapper> objectMapperProvider) {
        this(properties, environment, broadcast, buildRestClient(properties),
                () -> objectMapperProvider.getObject());
    }

    /**
     * 构造快照持有者（可注入广播实现与 RestClient，供单测替换）
     *
     * @param properties 数据策略配置
     * @param environment 环境
     * @param broadcast 广播订阅实现（可空）
     * @param restClient 出站客户端
     * @param objectMapper Jackson 序列化器
     */
    AbacSnapshotHolder(AbacProperties properties, Environment environment, SnapshotBroadcast broadcast,
                       RestClient restClient, ObjectMapper objectMapper) {
        this(properties, environment, broadcast, restClient, () -> objectMapper);
    }

    /**
     * 构造快照持有者（序列化器供应器）
     *
     * @param properties 数据策略配置
     * @param environment 环境
     * @param broadcast 广播订阅实现（可空）
     * @param restClient 出站客户端
     * @param objectMapperSupplier Jackson 序列化器供应器
     */
    private AbacSnapshotHolder(AbacProperties properties, Environment environment, SnapshotBroadcast broadcast,
                               RestClient restClient, Supplier<ObjectMapper> objectMapperSupplier) {
        this.properties = properties;
        this.environment = environment;
        this.broadcast = broadcast;
        this.restClient = restClient;
        this.objectMapperSupplier = objectMapperSupplier;
    }

    /**
     * 构造带内网令牌与超时的出站客户端
     *
     * @param properties 数据策略配置
     * @return RestClient
     */
    private static RestClient buildRestClient(AbacProperties properties) {
        Duration timeout = Duration.ofMillis(Math.max(100, properties.getTimeoutMillis()));
        HttpClient httpClient = HttpClient.newBuilder().connectTimeout(timeout).build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(timeout);
        return InternalTokenSupport.builder()
                .baseUrl(properties.getAuthUrl())
                .requestFactory(requestFactory)
                .build();
    }

    /**
     * 启动时订阅跨实例刷新主题（不发起网络请求）
     */
    @PostConstruct
    void subscribe() {
        if (!properties.isEnabled()) {
            return;
        }
        if (broadcast == null || !properties.isBroadcastEnabled()) {
            log.info("[AbacSnapshot] 跨实例广播未启用（Redisson 不可用或开关关闭），仅依赖启动加载与定时刷新");
            return;
        }
        try {
            subscription = broadcast.subscribe(TOPIC_NAME, this::handleMessage);
        } catch (RuntimeException e) {
            log.warn("[AbacSnapshot] 跨实例广播订阅失败，降级为定时刷新: {}", e.getMessage());
        }
    }

    /**
     * 应用就绪后预加载快照并启动定时刷新
     */
    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        if (!properties.isEnabled()) {
            return;
        }
        reload();
        startScheduler();
    }

    /**
     * 重新拉取并解析本服务数据策略快照（不抛异常；失败保留旧快照）
     *
     * @return 拉取并解析成功返回 {@code true}
     */
    public synchronized boolean reload() {
        if (!properties.isEnabled()) {
            return false;
        }
        lastAttemptAt = System.currentTimeMillis();
        try {
            String serviceName = resolveServiceName();
            if (!StringUtils.hasText(serviceName)) {
                log.warn("[AbacSnapshot] 缺少服务名（spring.application.name / whale.abac.service-name），跳过加载");
                return false;
            }
            String body = restClient.get()
                    .uri(properties.getSnapshotPath() + "?serviceName={serviceName}", serviceName)
                    .accept(MediaType.APPLICATION_JSON)
                    .retrieve()
                    .body(String.class);
            List<AbacPolicyRule> parsed = parse(body);
            if (parsed == null) {
                return false;
            }
            this.rules = List.copyOf(parsed);
            this.loaded = true;
            log.info("[AbacSnapshot] 数据策略快照已加载: service={}, policies={}", serviceName, rules.size());
            return true;
        } catch (RuntimeException e) {
            log.warn("[AbacSnapshot] 数据策略快照加载失败，保留旧快照（{} 条）: {}", rules.size(), e.getMessage());
            return false;
        }
    }

    /**
     * 解析 auth 统一响应体并编译策略规则
     *
     * @param body 响应体文本
     * @return 规则列表；响应失败或结构非法返回 {@code null}
     */
    private List<AbacPolicyRule> parse(String body) {
        if (!StringUtils.hasText(body)) {
            log.warn("[AbacSnapshot] 快照响应为空");
            return null;
        }
        JsonNode root;
        try {
            root = objectMapperSupplier.get().readTree(body);
        } catch (RuntimeException e) {
            log.warn("[AbacSnapshot] 快照响应 JSON 解析失败: {}", e.getMessage());
            return null;
        }
        if (root == null || root.path("code").asInt(-1) != 0) {
            log.warn("[AbacSnapshot] 快照响应业务码非成功: code={}",
                    root == null ? null : root.path("code").asInt(-1));
            return null;
        }
        JsonNode data = root.path("data");
        if (!data.isArray()) {
            log.warn("[AbacSnapshot] 快照响应 data 非数组");
            return null;
        }
        List<AbacPolicyRule> compiled = new ArrayList<>();
        for (JsonNode item : data) {
            String policyCode = item.path("policyCode").asText("");
            String resourcePattern = item.path("resourcePattern").asText("");
            String action = item.path("action").asText("");
            String subjectType = item.path("subjectType").asText("");
            String subjectValue = item.path("subjectValue").asText("");
            String effect = item.path("effect").asText("");
            if (!StringUtils.hasText(policyCode) || !StringUtils.hasText(resourcePattern)
                    || !StringUtils.hasText(action) || !StringUtils.hasText(subjectType)
                    || !StringUtils.hasText(effect)) {
                log.warn("[AbacSnapshot] 策略条目字段缺失，跳过: policyCode={}", policyCode);
                continue;
            }
            String conditionJson = item.hasNonNull("conditionJson") ? item.path("conditionJson").asText("") : null;
            compiled.add(new AbacPolicyRule(policyCode, resourcePattern, action, subjectType, subjectValue,
                    effect, item.path("priority").asInt(100), conditionJson));
        }
        return compiled;
    }

    /**
     * 解析本服务名：显式配置优先，缺省取 {@code spring.application.name}
     *
     * @return 服务名（可能为空串）
     */
    private String resolveServiceName() {
        if (StringUtils.hasText(properties.getServiceName())) {
            return properties.getServiceName().trim();
        }
        String fromEnv = environment.getProperty("spring.application.name", "");
        return fromEnv == null ? "" : fromEnv.trim();
    }

    /**
     * 处理跨实例广播消息（忽略本实例回声）
     *
     * @param message 消息文本
     */
    private void handleMessage(String message) {
        if (message == null || !message.startsWith(MESSAGE_PREFIX)) {
            return;
        }
        String sender = message.substring(MESSAGE_PREFIX.length());
        if (instanceId.equals(sender)) {
            return;
        }
        reload();
    }

    /**
     * 启动定时刷新兜底
     */
    private void startScheduler() {
        int interval = properties.getRefreshIntervalSeconds();
        if (interval <= 0 || scheduler != null) {
            return;
        }
        scheduler = Executors.newSingleThreadScheduledExecutor(runnable -> {
            Thread thread = new Thread(runnable, "abac-snapshot-refresh");
            thread.setDaemon(true);
            return thread;
        });
        scheduler.scheduleWithFixedDelay(this::reload, interval, interval, TimeUnit.SECONDS);
    }

    /**
     * 停止定时任务并取消订阅
     */
    @PreDestroy
    public void shutdown() {
        if (scheduler != null) {
            scheduler.shutdownNow();
            scheduler = null;
        }
        SnapshotBroadcast.Handle current = subscription;
        if (current != null) {
            try {
                current.unsubscribe();
            } catch (RuntimeException e) {
                log.debug("[AbacSnapshot] 广播取消订阅失败: {}", e.getMessage());
            }
            subscription = null;
        }
    }

    /**
     * 当前快照规则（未加载成功时按最小间隔触发懒加载）
     *
     * @return 规则列表（不可变）
     */
    public List<AbacPolicyRule> rules() {
        if (!loaded && shouldRetryLoad()) {
            reload();
        }
        return rules;
    }

    /**
     * 是否已成功加载过快照
     *
     * @return 已加载返回 {@code true}
     */
    public boolean isLoaded() {
        return loaded;
    }

    /**
     * 当前快照条数（供诊断与单测）
     *
     * @return 规则条数
     */
    public int size() {
        return rules.size();
    }

    /**
     * 判断未加载成功时是否已过最小重试间隔
     *
     * @return 允许重试返回 {@code true}
     */
    private boolean shouldRetryLoad() {
        return System.currentTimeMillis() - lastAttemptAt >= MIN_RETRY_INTERVAL_MILLIS;
    }
}
