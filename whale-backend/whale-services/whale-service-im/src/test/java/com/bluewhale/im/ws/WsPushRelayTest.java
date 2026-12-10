package com.bluewhale.im.ws;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.core.StringRedisTemplate;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.nio.charset.StandardCharsets;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * {@link WsPushRelay} 单元测试：定向投递、自我回环抑制、频道消息投本地。
 *
 * @author BlueWhale
 */
class WsPushRelayTest {

    private static final long USER_ID = 7L;

    private final StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);

    private final WsSessionRegistry registry = mock(WsSessionRegistry.class);

    private final InstanceIdentity identity = new InstanceIdentity("inst-a");

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private final WsPushRelay relay =
            new WsPushRelay(redisTemplate, registry, identity, objectMapper, true);

    @Test
    @DisplayName("转发到其他实例：投递到目标频道")
    void shouldPublishToTargetChannel() {
        relay.relay(USER_ID, "inst-b", "{\"type\":\"pong\"}");

        verify(redisTemplate).convertAndSend(eq("whale:im:ws:push:inst-b"), anyString());
    }

    @Test
    @DisplayName("路由指向本机但本地无会话：丢弃，避免自我回环")
    void shouldDropSelfTarget() {
        relay.relay(USER_ID, "inst-a", "{\"type\":\"pong\"}");

        verifyNoInteractions(redisTemplate);
    }

    @Test
    @DisplayName("收到本实例频道消息：投递给本地会话")
    void shouldDeliverOnMessage() {
        Message message = mock(Message.class);
        String body = "{\"userId\":7,\"payload\":\"{\\\"type\\\":\\\"pong\\\"}\"}";
        when(message.getBody()).thenReturn(body.getBytes(StandardCharsets.UTF_8));

        relay.onMessage(message, null);

        verify(registry).sendPayload(7L, "{\"type\":\"pong\"}");
    }
}
