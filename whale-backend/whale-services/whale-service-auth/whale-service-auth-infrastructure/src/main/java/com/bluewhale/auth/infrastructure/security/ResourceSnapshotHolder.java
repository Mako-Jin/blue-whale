package com.bluewhale.auth.infrastructure.security;

import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.event.ResourceDomainEvent;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import com.bluewhale.auth.infrastructure.config.ResourceDrivenProperties;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.redisson.api.RTopic;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.server.PathContainer;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.util.StringUtils;
import org.springframework.web.util.pattern.PathPatternParser;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * 本地资源判权快照（资源驱动鉴权 P4 / B0 auth 自证）。
 *
 * <p>快照来源：本服务库 {@code sys_resource} 中 {@code service_name=本服务} 的启用 API 资源，
 * 连同 {@code sys_resource_permission} 绑定权限码，按 {@link PathPattern} 编译后常驻内存。</p>
 *
 * <p>刷新路径：① 本实例管理端改了资源后发布 {@link ResourceDomainEvent}，事务提交后
 * {@link #onResourceChanged} 重新加载并经 Redisson RTopic 通知其他实例；② 定时刷新兜底
 * （默认 60s）；③ 收到其他实例广播后重新加载。Redisson 不可用时自动降级为「本实例事件 + 定时刷新」。</p>
 *
 * <p>加载失败（如库抖动、迁移未完成）保留旧快照并记 WARN，不抛出异常；首次命中按懒加载触发。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ResourceSnapshotHolder {

    /** 跨实例刷新广播主题 */
    public static final String TOPIC_NAME = "auth:resource-snapshot:refresh";

    /** 广播消息前缀（v1|REFRESH|{instanceId}） */
    private static final String MESSAGE_PREFIX = "v1|REFRESH|";

    private final ResourceRepository resourceRepository;
    private final ResourceDrivenProperties properties;
    private final ObjectProvider<RedissonClient> redissonProvider;

    private final PathPatternParser pathParser = PathPatternParser.defaultInstance;
    private final String instanceId = UUID.randomUUID().toString().replace("-", "");

    /** 当前快照（不可变列表，整体替换） */
    private volatile List<ResourceRule> rules = List.of();

    /** 是否已成功加载过（懒加载判定） */
    private volatile boolean loaded;

    private RTopic topic;
    private Integer listenerId;
    private ScheduledExecutorService scheduler;

    /**
     * 启动时订阅跨实例刷新主题（不查询数据库，避免早于 Flyway 迁移）
     */
    @PostConstruct
    void subscribe() {
        if (!properties.isEnabled()) {
            return;
        }
        RedissonClient client = redissonProvider.getIfAvailable();
        if (client == null || !properties.isBroadcastEnabled()) {
            log.info("资源快照跨实例广播未启用（Redisson 不可用或开关关闭），仅依赖本实例事件与定时刷新");
            return;
        }
        try {
            RTopic rt = client.getTopic(TOPIC_NAME);
            listenerId = rt.addListener(String.class, (channel, message) -> handleMessage(message));
            topic = rt;
        } catch (RuntimeException e) {
            log.warn("资源快照跨实例广播订阅失败，降级为本实例刷新: {}", e.getMessage());
        }
    }

    /**
     * 应用就绪后预加载快照并启动定时刷新（仅资源驱动开启时）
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
     * 重新加载本服务资源快照（不抛异常）
     */
    public synchronized void reload() {
        if (!properties.isEnabled()) {
            return;
        }
        try {
            List<ResourceAggregate> resources = resourceRepository.findEnabledByService(properties.getServiceName());
            List<ResourceRule> compiled = new ArrayList<>();
            for (ResourceAggregate resource : resources) {
                if (!ResourceAggregate.TYPE_API.equals(resource.getResourceType())
                        || !StringUtils.hasText(resource.getHttpMethod())
                        || !StringUtils.hasText(resource.getPathPattern())) {
                    continue;
                }
                try {
                    compiled.add(ResourceRule.from(resource, pathParser));
                } catch (RuntimeException e) {
                    log.warn("资源路径模板非法，跳过: resourceKey={}, pattern={}, reason={}",
                            resource.getResourceKey(), resource.getPathPattern(), e.getMessage());
                }
            }
            this.rules = List.copyOf(compiled);
            this.loaded = true;
            log.info("资源判权快照已加载: service={}, rules={}", properties.getServiceName(), rules.size());
        } catch (RuntimeException e) {
            log.warn("资源判权快照加载失败，保留旧快照（{} 条）: {}", rules.size(), e.getMessage());
        }
    }

    /**
     * 按 HTTP 方法与路径匹配资源规则
     *
     * @param method HTTP 方法
     * @param path 请求路径（不含上下文与查询串）
     * @return 命中的规则；未命中返回空
     */
    public Optional<ResourceRule> match(String method, String path) {
        if (!loaded) {
            reload();
        }
        if (rules.isEmpty()) {
            return Optional.empty();
        }
        PathContainer container = PathContainer.parsePath(path);
        for (ResourceRule rule : rules) {
            if (rule.matches(method, container)) {
                return Optional.of(rule);
            }
        }
        return Optional.empty();
    }

    /**
     * 本实例资源变更（事务提交后）：重载并广播其他实例
     *
     * @param event 资源领域事件
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onResourceChanged(ResourceDomainEvent event) {
        if (!properties.isEnabled()) {
            return;
        }
        reload();
        broadcast();
    }

    /**
     * 广播刷新消息给其他实例（尽力而为）
     */
    private void broadcast() {
        RTopic current = topic;
        if (current == null || !properties.isBroadcastEnabled()) {
            return;
        }
        try {
            current.publish(MESSAGE_PREFIX + instanceId);
        } catch (RuntimeException e) {
            log.debug("资源快照刷新广播失败: {}", e.getMessage());
        }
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
            Thread thread = new Thread(runnable, "resource-snapshot-refresh");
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
        RTopic current = topic;
        if (current != null && listenerId != null) {
            try {
                current.removeListener(listenerId);
            } catch (RuntimeException e) {
                log.debug("资源快照广播取消订阅失败: {}", e.getMessage());
            }
            topic = null;
            listenerId = null;
        }
    }

    /**
     * 当前快照条数（供诊断与单测）
     *
     * @return 规则条数
     */
    public int size() {
        return rules.size();
    }
}
