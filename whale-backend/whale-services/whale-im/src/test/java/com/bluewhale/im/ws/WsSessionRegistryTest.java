package com.bluewhale.im.ws;

import com.bluewhale.im.service.PresenceService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link WsSessionRegistry} 单元测试：多端注册、最后连接判定、断链摘除。
 *
 * @author BlueWhale
 */
class WsSessionRegistryTest {

    private static final long USER_ID = 10L;

    /** 与 {@link WsSessionRegistry} 的单用户连接上限保持一致 */
    private static final int MAX_SESSIONS = 5;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private final PresenceService presenceService = mock(PresenceService.class);

    private final WsSessionRegistry registry = new WsSessionRegistry(objectMapper, presenceService);

    private final WebSocketSession session = mock(WebSocketSession.class);

    /**
     * 默认会话处于打开状态
     */
    @BeforeEach
    void setUp() {
        when(session.isOpen()).thenReturn(true);
    }

    @Test
    @DisplayName("send：按用户推送已序列化的 JSON 帧")
    void sendShouldDeliverJsonFrame() throws IOException {
        registry.register(USER_ID, session);

        registry.send(USER_ID, WsFrames.pong());

        ArgumentCaptor<TextMessage> captor = ArgumentCaptor.forClass(TextMessage.class);
        verify(session).sendMessage(captor.capture());
        assertTrue(captor.getValue().getPayload().contains("\"type\":\"pong\""));
    }

    @Test
    @DisplayName("unregister：仅最后一个连接断开时返回 true")
    void unregisterShouldReportLastSession() {
        WebSocketSession second = mock(WebSocketSession.class);
        registry.register(USER_ID, session);
        registry.register(USER_ID, second);

        assertFalse(registry.unregister(USER_ID, session));
        assertTrue(registry.unregister(USER_ID, second));
    }

    @Test
    @DisplayName("register：单用户超过连接上限时拒绝新连接")
    void registerShouldRejectOverLimit() {
        for (int i = 0; i < MAX_SESSIONS; i++) {
            assertTrue(registry.register(USER_ID, mock(WebSocketSession.class)));
        }

        assertFalse(registry.register(USER_ID, mock(WebSocketSession.class)));
    }

    @Test
    @DisplayName("send：发送失败时摘除会话，后续不再重复推送")
    void sendShouldDropBrokenSession() throws IOException {
        registry.register(USER_ID, session);
        doThrow(new IOException("broken")).when(session).sendMessage(any(TextMessage.class));

        registry.send(USER_ID, WsFrames.pong());
        registry.send(USER_ID, WsFrames.pong());

        verify(session, times(1)).sendMessage(any(TextMessage.class));
    }

    @Test
    @DisplayName("send：最后一个连接推送失败时清除在线状态")
    void sendFailureOnLastSessionShouldClearPresence() throws IOException {
        registry.register(USER_ID, session);
        doThrow(new IOException("broken")).when(session).sendMessage(any(TextMessage.class));

        registry.send(USER_ID, WsFrames.pong());

        verify(presenceService).offline(USER_ID);
    }

    @Test
    @DisplayName("send：仍有其他端在线时推送失败不清除在线状态")
    void sendFailureWithOtherSessionShouldKeepPresence() throws IOException {
        WebSocketSession second = openSession();
        registry.register(USER_ID, session);
        registry.register(USER_ID, second);
        doThrow(new IOException("broken")).when(session).sendMessage(any(TextMessage.class));

        registry.send(USER_ID, WsFrames.pong());

        verify(presenceService, never()).offline(USER_ID);
    }

    @Test
    @DisplayName("并发注册/注销：注册成功的会话一定还挂在表上，能收到推送")
    void registerConcurrentWithUnregisterShouldNotOrphanSession() throws Exception {
        /* 竞态窗口：最后一个连接断开时 unregister 把空集合摘掉，同时新连接正在注册。
           旧写法「computeIfAbsent 拿引用 + 单独 add」会把新会话放进已被摘除的集合，
           连接开着却永远收不到推送。这里反复对打，钉住「注册成功即可达」这一不变量 */
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            for (int round = 0; round < 300; round++) {
                WebSocketSession leaving = openSession();
                registry.register(USER_ID, leaving);

                WebSocketSession joining = openSession();
                AtomicInteger delivered = new AtomicInteger();
                doAnswer(invocation -> {
                    delivered.incrementAndGet();
                    return null;
                }).when(joining).sendMessage(any(TextMessage.class));

                CountDownLatch start = new CountDownLatch(1);
                Future<Boolean> closed = pool.submit(() -> {
                    start.await();
                    return registry.unregister(USER_ID, leaving);
                });
                Future<Boolean> opened = pool.submit(() -> {
                    start.await();
                    return registry.register(USER_ID, joining);
                });
                start.countDown();
                closed.get(5, TimeUnit.SECONDS);
                boolean accepted = opened.get(5, TimeUnit.SECONDS);

                if (accepted) {
                    registry.send(USER_ID, WsFrames.pong());
                    assertEquals(1, delivered.get(), "注册成功的会话必须能收到推送（第 " + round + " 轮）");
                }
                registry.unregister(USER_ID, joining);
            }
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    @DisplayName("shutdown：停机时主动关闭全部连接、清除在线状态并清空注册表")
    void shutdownShouldCloseAllSessionsAndClearPresence() throws IOException {
        WebSocketSession second = openSession();
        registry.register(USER_ID, session);
        registry.register(USER_ID, second);

        registry.shutdown();

        verify(session).close(CloseStatus.SERVICE_RESTARTED);
        verify(second).close(CloseStatus.SERVICE_RESTARTED);
        verify(presenceService).offline(USER_ID);
        assertEquals(0L, registry.activeConnections());
    }

    /**
     * 构造处于打开状态的会话桩
     *
     * @return 会话桩
     */
    private static WebSocketSession openSession() {
        WebSocketSession stub = mock(WebSocketSession.class);
        when(stub.isOpen()).thenReturn(true);
        return stub;
    }
}
