package com.bluewhale.farm.interfaces.sse;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/**
 * SSE 农场事件发布器单测：订阅 / 推送 / 关闭收口。
 *
 * @author BlueWhale
 */
class SseFarmEventPublisherTest {

    @Test
    @DisplayName("订阅后按用户推送，无连接与关闭时都不抛错")
    void shouldSubscribePublishAndDispose() {
        SseFarmEventPublisher publisher = new SseFarmEventPublisher();
        try {
            SseEmitter emitter = publisher.subscribe(1L);
            assertNotNull(emitter);
            // 尚未注册容器 handler 时 SseEmitter 会缓存早期事件，推送不应抛错
            assertDoesNotThrow(() -> publisher.publish(1L, 3L));
            // 没有连接的用户直接返回
            assertDoesNotThrow(() -> publisher.publish(2L, 1L));
        } finally {
            assertDoesNotThrow(publisher::dispose);
        }
    }
}
