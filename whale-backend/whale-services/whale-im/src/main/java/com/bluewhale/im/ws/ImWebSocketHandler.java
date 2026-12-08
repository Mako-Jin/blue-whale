package com.bluewhale.im.ws;

import com.bluewhale.common.i18n.ResultMessages;
import com.bluewhale.common.i18n.WsUiLocale;
import com.bluewhale.im.service.PresenceService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.util.Locale;

/**
 * WebIM WebSocket 帧处理器。
 *
 * <p>生命周期：握手成功后注册会话、刷新在线状态并下发 {@code ready} 首帧；
 * 收到 {@code ping} 帧续期在线状态并回 {@code pong}；连接断开时摘除会话，
 * 该用户最后一个连接断开即清除在线状态。</p>
 *
 * <p>本波只处理心跳与协议错误，消息发送仍走 REST，服务端在事务提交后主动推送
 * {@code message.new}；机器人流式帧由 M2 接入。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class ImWebSocketHandler extends TextWebSocketHandler {

    /** 会话属性键：握手阶段写入的认证用户ID */
    public static final String ATTR_USER_ID = "whale.im.ws.userId";

    /**
     * 单帧最大长度（字符）。
     *
     * <p>上行只有 {@code ping} 这种几十字节的帧，消息发送走 REST。此前没有任何上限，
     * 客户端可以推一个大几 MB 的 JSON 进来，{@code readTree} 直接按内存膨胀解析
     * （容器虽然会在缓冲上限处拒绝，但那是无提示的 1009 断开，用户只看到「连接断了」）。
     * 与世界频道同一口径：超长给错误帧再关闭。</p>
     */
    private static final int MAX_PAYLOAD_CHARS = 4096;

    private final WsSessionRegistry registry;

    private final WsRouteTable routeTable;

    private final PresenceService presenceService;

    private final ObjectMapper objectMapper;

    private final long heartbeatSeconds;

    /**
     * 构造 WebSocket 处理器。
     *
     * @param registry        会话注册表
     * @param routeTable      跨实例路由表
     * @param presenceService 在线状态服务
     * @param objectMapper    Jackson 序列化器
     * @param heartbeatSeconds 建议心跳间隔（秒）
     */
    public ImWebSocketHandler(WsSessionRegistry registry, WsRouteTable routeTable,
                              PresenceService presenceService, ObjectMapper objectMapper,
                              @Value("${whale.im.ws.heartbeat-seconds:30}") long heartbeatSeconds) {
        this.registry = registry;
        this.routeTable = routeTable;
        this.presenceService = presenceService;
        this.objectMapper = objectMapper;
        this.heartbeatSeconds = heartbeatSeconds;
    }

    /**
     * 连接建立：注册会话、标记在线并下发就绪帧。
     *
     * @param session WebSocket 会话
     */
    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        Long userId = userId(session);
        if (userId == null) {
            closeQuietly(session, CloseStatus.POLICY_VIOLATION);
            return;
        }
        if (!registry.register(userId, session)) {
            closeQuietly(session, CloseStatus.POLICY_VIOLATION);
            return;
        }
        presenceService.touch(userId);
        /* 登记「用户 → 本实例」路由，其他实例广播时才能定向找到这条连接 */
        routeTable.register(userId);
        registry.send(userId, WsFrames.ready(userId, heartbeatSeconds));
        log.info("WS 已连接: userId={}, sessionId={}", userId, session.getId());
    }

    /**
     * 文本帧处理：仅支持 {@code ping} 心跳，其余类型返回协议错误帧。
     *
     * @param session WebSocket 会话
     * @param message 文本帧
     */
    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        Locale previous = WsUiLocale.bind(session.getAttributes());
        try {
            Long userId = userId(session);
            if (userId == null) {
                return;
            }
            presenceService.touch(userId);
            /* 心跳同时给路由续期：用户静默期不产生业务帧，只靠 ping 维持路由 TTL */
            routeTable.register(userId);
            String payload = message.getPayload();
            if (payload != null && payload.length() > MAX_PAYLOAD_CHARS) {
                log.warn("WS 帧过大，拒绝并关闭: userId={}, chars={}", userId, payload.length());
                registry.send(userId, WsFrames.error(
                        ResultMessages.text("ws.frame.too-large", "帧过大")));
                closeQuietly(session, CloseStatus.TOO_BIG_TO_PROCESS);
                return;
            }
            String type = parseType(payload);
            if (WsFrames.TYPE_PING.equals(type)) {
                registry.send(userId, WsFrames.pong());
                return;
            }
            log.warn("忽略未知 WS 帧: userId={}, type={}", userId, type);
            registry.send(userId, WsFrames.error(
                    ResultMessages.text("ws.frame.unsupported", "不支持的帧类型")));
        } finally {
            WsUiLocale.restore(previous);
        }
    }

    /**
     * 连接关闭：摘除会话；最后一个连接断开时由注册表清除在线状态。
     *
     * @param session WebSocket 会话
     * @param status  关闭状态
     */
    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        Long userId = userId(session);
        if (userId == null) {
            return;
        }
        registry.unregister(userId, session);
        /* 只有最后一个连接断开才删路由；多端在线时删掉会让其他实例的推送找不到入口 */
        if (!registry.hasSessions(userId)) {
            routeTable.unregister(userId);
        }
        log.info("WS 已断开: userId={}, status={}", userId, status);
    }

    /**
     * 传输异常：记录日志并关闭会话（清理依赖关闭回调）。
     *
     * @param session   WebSocket 会话
     * @param exception 异常
     */
    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        log.warn("WS 传输异常: sessionId={}", session.getId(), exception);
        closeQuietly(session, CloseStatus.SERVER_ERROR);
    }

    /**
     * 读取握手阶段写入的用户ID。
     *
     * @param session WebSocket 会话
     * @return 用户ID；未认证返回 {@code null}
     */
    private Long userId(WebSocketSession session) {
        Object value = session.getAttributes().get(ATTR_USER_ID);
        return value instanceof Long userId ? userId : null;
    }

    /**
     * 解析帧类型。
     *
     * @param payload 帧文本
     * @return 帧类型；解析失败或无 type 字段返回 {@code null}
     */
    private String parseType(String payload) {
        try {
            JsonNode node = objectMapper.readTree(payload);
            JsonNode type = node.get("type");
            return type == null ? null : type.asText();
        } catch (RuntimeException e) {
            log.warn("WS 帧解析失败: {}", e.getMessage());
            return null;
        }
    }

    /**
     * 静默关闭会话。
     *
     * @param session WebSocket 会话
     * @param status  关闭状态
     */
    private void closeQuietly(WebSocketSession session, CloseStatus status) {
        try {
            session.close(status);
        } catch (IOException | RuntimeException e) {
            log.debug("WS 会话关闭失败: sessionId={}", session.getId(), e);
        }
    }
}
