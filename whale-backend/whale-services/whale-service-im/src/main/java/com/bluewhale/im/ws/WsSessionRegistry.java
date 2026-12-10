package com.bluewhale.im.ws;

import com.bluewhale.im.service.PresenceService;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 在线 WebSocket 会话注册表。
 *
 * <p>以用户ID为维度维护连接集合，支持一个用户多端同时在线；推送时对单个会话加锁，
 * 发送失败或半开连接直接摘除，避免脏会话堆积。摘除最后一个连接时同步清除在线状态——
 * 推送失败路径不会触发 {@code afterConnectionClosed}，若只在该回调里清 presence，
 * 连接已死但用户会一直显示在线直到 Redis TTL 到期。一期单实例内存注册；
 * 多实例部署时以 Redis Pub/Sub 广播（规划 §5.3 二期）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WsSessionRegistry {

    /** Jackson 序列化器（Spring 管理的 Jackson 3 实例） */
    private final ObjectMapper objectMapper;

    /** 在线状态服务：最后一个连接摘除时清除在线标记 */
    private final PresenceService presenceService;

    /** 单用户最大并行连接数（多端登录上限） */
    private static final int MAX_SESSIONS_PER_USER = 5;

    /** 用户ID → 该用户的全部在线会话 */
    private final Map<Long, Set<WebSocketSession>> sessions = new ConcurrentHashMap<>();

    /**
     * 注册会话。
     *
     * <p>「取集合 + 判上限 + 加入」必须在同一次 {@code compute} 内完成：分开写会留下
     * 一个孤儿窗口——注册线程拿到集合引用后，最后一个连接恰好断开、`unregister`
     * 把空集合从表里移除，注册线程再把会话加进这个已经不在表里的集合。结果是会话
     * 一直开着、却再也收不到任何推送，表现为「连上了但一条消息都不来」。</p>
     *
     * @param userId  用户ID
     * @param session WebSocket 会话
     * @return 是否注册成功；超过单用户连接上限返回 {@code false}
     */
    public boolean register(Long userId, WebSocketSession session) {
        AtomicBoolean accepted = new AtomicBoolean(false);
        sessions.compute(userId, (key, existing) -> {
            Set<WebSocketSession> userSessions = existing == null
                    ? ConcurrentHashMap.newKeySet() : existing;
            if (userSessions.size() >= MAX_SESSIONS_PER_USER) {
                log.warn("WS 连接数超过上限，拒绝新连接: userId={}", userId);
                return userSessions;
            }
            userSessions.add(session);
            accepted.set(true);
            return userSessions;
        });
        return accepted.get();
    }

    /**
     * 摘除会话；空集合随表项一起移除（与 {@link #register} 同属一次 key 原子操作）。
     *
     * <p>最后一个连接被摘除时在这里统一清除在线状态：正常断开走
     * {@code afterConnectionClosed}，推送失败/半开连接走发送路径，两条路径都经过本方法，
     * 不会出现「连接已摘除、presence 还在」的幽灵在线。</p>
     *
     * @param userId  用户ID
     * @param session WebSocket 会话
     * @return 该用户是否已无任何在线会话；会话根本不在表里时返回 {@code false}
     */
    public boolean unregister(Long userId, WebSocketSession session) {
        AtomicBoolean lastSession = new AtomicBoolean(false);
        sessions.computeIfPresent(userId, (key, userSessions) -> {
            userSessions.remove(session);
            if (userSessions.isEmpty()) {
                lastSession.set(true);
                return null;
            }
            return userSessions;
        });
        if (lastSession.get()) {
            presenceService.offline(userId);
        }
        return lastSession.get();
    }

    /**
     * 向单个用户推送帧。
     *
     * @param userId 用户ID
     * @param frame  帧对象
     */
    public void send(Long userId, Map<String, Object> frame) {
        send(List.of(userId), frame);
    }

    /**
     * 判断用户在当前实例是否有在线会话。
     *
     * @param userId 用户ID
     * @return 有连接返回 {@code true}
     */
    public boolean hasSessions(Long userId) {
        Set<WebSocketSession> userSessions = sessions.get(userId);
        return userSessions != null && !userSessions.isEmpty();
    }

    /**
     * 当前在线用户ID集合（供停机时清理路由）。
     *
     * @return 用户ID集合（快照）
     */
    public Set<Long> activeUserIds() {
        return Set.copyOf(sessions.keySet());
    }

    /**
     * 向多个用户推送同一帧（序列化一次）。
     *
     * @param userIds 用户ID集合
     * @param frame   帧对象
     */
    public void send(Collection<Long> userIds, Map<String, Object> frame) {
        String payload = serialize(frame);
        if (payload == null) {
            return;
        }
        for (Long userId : userIds) {
            sendPayload(userId, payload);
        }
    }

    /**
     * 序列化帧对象。
     *
     * @param frame 帧对象
     * @return JSON 文本；序列化失败返回 {@code null}
     */
    private String serialize(Map<String, Object> frame) {
        try {
            return objectMapper.writeValueAsString(frame);
        } catch (RuntimeException e) {
            log.warn("WS 帧序列化失败", e);
            return null;
        }
    }

    /**
     * 向单个用户的全部会话发送已序列化载荷。
     *
     * <p>供跨实例中继复用：远端实例把已序列化的帧原样投递到本地，不需要二次序列化。</p>
     *
     * @param userId  用户ID
     * @param payload JSON 文本
     */
    public void sendPayload(Long userId, String payload) {
        Set<WebSocketSession> userSessions = sessions.get(userId);
        if (userSessions == null || userSessions.isEmpty()) {
            return;
        }
        for (WebSocketSession session : userSessions) {
            sendToSession(userId, session, payload);
        }
    }

    /**
     * 向单个会话发送文本消息；失败时摘除并关闭。
     *
     * @param userId  用户ID
     * @param session WebSocket 会话
     * @param payload JSON 文本
     */
    private void sendToSession(Long userId, WebSocketSession session, String payload) {
        try {
            if (!session.isOpen()) {
                unregister(userId, session);
                return;
            }
            synchronized (session) {
                session.sendMessage(new TextMessage(payload));
            }
        } catch (IOException | RuntimeException e) {
            log.warn("WS 推送失败，摘除会话: userId={}", userId, e);
            unregister(userId, session);
            closeQuietly(session);
        }
    }

    /**
     * 当前在线连接总数（供指标采集）。
     *
     * @return 连接数
     */
    public long activeConnections() {
        return sessions.values().stream().mapToLong(Set::size).sum();
    }

    /**
     * 应用停机时主动关闭全部连接。
     *
     * <p>不主动关闭时，客户端只会收到 TCP RST，不会触发 {@code afterConnectionClosed}，
     * 在线状态要等到 Redis TTL 到期才消失，表现为「服务已停、用户仍显示在线」。
     * 这里以 {@link CloseStatus#SERVICE_RESTARTED} 正常关闭，并同步清除在线标记。</p>
     */
    @PreDestroy
    public void shutdown() {
        for (Map.Entry<Long, Set<WebSocketSession>> entry : sessions.entrySet()) {
            for (WebSocketSession session : entry.getValue()) {
                closeWith(session, CloseStatus.SERVICE_RESTARTED);
            }
            presenceService.offline(entry.getKey());
        }
        sessions.clear();
        log.info("WS 注册表已关闭全部连接");
    }

    /**
     * 以指定状态关闭会话（停机路径，失败只记日志）。
     *
     * @param session WebSocket 会话
     * @param status  关闭状态
     */
    private static void closeWith(WebSocketSession session, CloseStatus status) {
        try {
            session.close(status);
        } catch (IOException | RuntimeException e) {
            log.debug("WS 会话关闭失败: sessionId={}", session.getId(), e);
        }
    }

    /**
     * 静默关闭会话。
     *
     * @param session WebSocket 会话
     */
    private void closeQuietly(WebSocketSession session) {
        try {
            session.close(CloseStatus.SERVER_ERROR);
        } catch (IOException | RuntimeException e) {
            log.debug("WS 会话关闭失败: sessionId={}", session.getId(), e);
        }
    }
}
