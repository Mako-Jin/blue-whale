package com.bluewhale.im.world;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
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
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link WorldSessionRegistry} 单元测试：多端注册、最后连接判定、断链摘除与并发注册。
 *
 * @author BlueWhale
 */
class WorldSessionRegistryTest {

    private static final long USER_ID = 20L;

    /** 与 {@link WorldSessionRegistry} 的单用户连接上限保持一致 */
    private static final int MAX_SESSIONS = 3;

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private final WorldSessionRegistry registry = new WorldSessionRegistry(objectMapper);

    private final WebSocketSession session = mock(WebSocketSession.class);

    /**
     * 默认会话处于打开状态
     */
    @BeforeEach
    void setUp() {
        when(session.isOpen()).thenReturn(true);
    }

    @Test
    @DisplayName("unregister：仅最后一个连接断开时返回 true")
    void unregisterShouldReportLastSession() {
        WebSocketSession second = openSession();
        registry.register(USER_ID, session);
        registry.register(USER_ID, second);

        assertFalse(registry.unregister(USER_ID, session));
        assertTrue(registry.unregister(USER_ID, second));
    }

    @Test
    @DisplayName("register：单用户超过连接上限时拒绝新连接")
    void registerShouldRejectOverLimit() {
        for (int i = 0; i < MAX_SESSIONS; i++) {
            assertTrue(registry.register(USER_ID, openSession()));
        }

        assertFalse(registry.register(USER_ID, openSession()));
    }

    @Test
    @DisplayName("send：发送失败时摘除连接，后续不再重复推送")
    void sendShouldDropBrokenSession() throws IOException {
        registry.register(USER_ID, session);
        doThrow(new IOException("broken")).when(session).sendMessage(any(TextMessage.class));

        registry.send(USER_ID, WorldFrames.error("x", "y"));
        registry.send(USER_ID, WorldFrames.error("x", "y"));

        verify(session, times(1)).sendMessage(any(TextMessage.class));
    }

    @Test
    @DisplayName("并发注册/注销：注册成功的连接一定还挂在表上，能收到推送")
    void registerConcurrentWithUnregisterShouldNotOrphanSession() throws Exception {
        /* 与聊天用的 WsSessionRegistry 同源缺陷：最后一个连接断开时把空集合摘掉，
           同时新连接注册，旧写法会把新会话放进孤儿集合——连接开着却收不到任何帧 */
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
                    registry.send(USER_ID, WorldFrames.error("x", "y"));
                    assertEquals(1, delivered.get(), "注册成功的连接必须能收到推送（第 " + round + " 轮）");
                }
                registry.unregister(USER_ID, joining);
            }
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    @DisplayName("shutdown：停机时主动关闭全部世界频道连接并清空注册表")
    void shutdownShouldCloseAllSessions() throws IOException {
        WebSocketSession second = openSession();
        registry.register(USER_ID, session);
        registry.register(USER_ID, second);

        registry.shutdown();

        verify(session).close(CloseStatus.SERVICE_RESTARTED);
        verify(second).close(CloseStatus.SERVICE_RESTARTED);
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
