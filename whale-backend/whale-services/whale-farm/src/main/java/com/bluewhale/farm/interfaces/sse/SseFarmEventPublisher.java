package com.bluewhale.farm.interfaces.sse;

import com.bluewhale.farm.application.event.FarmEventPublisher;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * 农场状态变更的 SSE 推送实现（单实例内存广播）。
 *
 * <p>每个登录用户一条长连接：写操作成功后推 {@code state-changed} 事件，
 * 客户端据此拉取最新状态，替代纯轮询的延迟。事件只带版本号，不推完整农场，
 * 避免长连接里堆积大对象；断线由客户端指数退避重连。</p>
 *
 * <p>当前按用户 ID 建连，适用于单实例部署；多实例广播需换成 Redis Pub/Sub
 * 或消息队列，届时只需替换本实现，应用层端口不变。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class SseFarmEventPublisher implements FarmEventPublisher {

    /** 心跳间隔（毫秒）：网关/代理通常在 60 秒无数据时断连 */
    private static final long HEARTBEAT_MS = 25_000L;

    /** 用户 ID → 该用户当前所有长连接（同一账号多标签页） */
    private final Map<Long, Set<SseEmitter>> emitters = new ConcurrentHashMap<>();

    /** 心跳线程：单线程守护，随服务关闭一起停 */
    private final ScheduledExecutorService heartbeat = Executors.newSingleThreadScheduledExecutor(runnable -> {
        Thread thread = new Thread(runnable, "farm-sse-heartbeat");
        thread.setDaemon(true);
        return thread;
    });

    /**
     * 构造并启动心跳。
     */
    public SseFarmEventPublisher() {
        heartbeat.scheduleAtFixedRate(this::sendHeartbeat, HEARTBEAT_MS, HEARTBEAT_MS, TimeUnit.MILLISECONDS);
    }

    /**
     * 订阅某个用户的农场事件。
     *
     * @param userId 用户 ID
     * @return SSE 连接；超时设为 0，由客户端主动断开或服务关闭
     */
    public SseEmitter subscribe(Long userId) {
        SseEmitter emitter = new SseEmitter(0L);
        emitters.computeIfAbsent(userId, key -> ConcurrentHashMap.newKeySet()).add(emitter);
        emitter.onCompletion(() -> remove(userId, emitter));
        emitter.onTimeout(() -> remove(userId, emitter));
        emitter.onError(error -> remove(userId, emitter));
        try {
            emitter.send(SseEmitter.event().name("ready").data(Map.of("userId", userId)));
        } catch (IOException exception) {
            remove(userId, emitter);
            emitter.completeWithError(exception);
        }
        return emitter;
    }

    @Override
    public void publish(Long userId, long stateVersion) {
        Set<SseEmitter> connections = emitters.get(userId);
        if (connections == null || connections.isEmpty()) {
            return;
        }
        Map<String, Object> payload = Map.of(
                "stateVersion", stateVersion,
                "serverTime", System.currentTimeMillis());
        for (SseEmitter emitter : connections) {
            try {
                emitter.send(SseEmitter.event().name("state-changed").data(payload));
            } catch (IOException | IllegalStateException exception) {
                remove(userId, emitter);
                emitter.completeWithError(exception);
            }
        }
    }

    /**
     * 心跳：网关空闲会断开 SSE，定期发注释帧保活。
     */
    private void sendHeartbeat() {
        for (Map.Entry<Long, Set<SseEmitter>> entry : emitters.entrySet()) {
            for (SseEmitter emitter : entry.getValue()) {
                try {
                    emitter.send(SseEmitter.event().comment("ping"));
                } catch (IOException | IllegalStateException exception) {
                    remove(entry.getKey(), emitter);
                    emitter.completeWithError(exception);
                }
            }
        }
    }

    /**
     * 移除一条连接；集合空了顺手清掉用户键。
     *
     * @param userId 用户 ID
     * @param emitter 连接
     */
    private void remove(Long userId, SseEmitter emitter) {
        emitters.computeIfPresent(userId, (key, connections) -> {
            connections.remove(emitter);
            return connections.isEmpty() ? null : connections;
        });
    }

    /**
     * 服务关闭：断开全部长连接并停心跳。
     */
    @PreDestroy
    public void dispose() {
        heartbeat.shutdownNow();
        emitters.forEach((userId, connections) -> connections.forEach(SseEmitter::complete));
        emitters.clear();
    }
}
