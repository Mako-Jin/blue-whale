package com.bluewhale.im.ws;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;

/**
 * 跨实例 WS 定向推送中继。
 *
 * <p>发送侧：本地没有目标用户会话时，把「用户ID + 已序列化帧」投递到
 * {@code whale:im:ws:push:{目标实例}}；接收侧：每个实例只订阅自己的频道，
 * 收到后投递给本地会话。这样一条消息最多跨一次 Redis，不会放大成广播。</p>
 *
 * <p>关闭 {@code whale.im.ws.relay-enabled} 时退化为单实例语义：远端用户直接跳过，
 * 由客户端重连或补拉兜底。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class WsPushRelay implements MessageListener {

    private final StringRedisTemplate redisTemplate;

    private final WsSessionRegistry registry;

    private final InstanceIdentity identity;

    private final ObjectMapper objectMapper;

    private final boolean enabled;

    /**
     * 构造推送中继。
     *
     * @param redisTemplate Redis 客户端
     * @param registry      本地会话注册表
     * @param identity      当前实例标识
     * @param objectMapper  JSON 序列化器
     * @param enabled       是否启用跨实例中继
     */
    public WsPushRelay(StringRedisTemplate redisTemplate, WsSessionRegistry registry,
                       InstanceIdentity identity, ObjectMapper objectMapper,
                       @Value("${whale.im.ws.relay-enabled:true}") boolean enabled) {
        this.redisTemplate = redisTemplate;
        this.registry = registry;
        this.identity = identity;
        this.objectMapper = objectMapper;
        this.enabled = enabled;
    }

    /**
     * 把帧转发到目标实例。
     *
     * @param userId         目标用户ID
     * @param targetInstance 目标实例ID
     * @param payload        已序列化的帧文本
     */
    public void relay(Long userId, String targetInstance, String payload) {
        if (!enabled || userId == null || targetInstance == null || payload == null) {
            return;
        }
        if (targetInstance.equals(identity.instanceId())) {
            /* 路由指向本机但本地没有会话：多半是刚断开，直接丢弃，避免自我回环 */
            return;
        }
        try {
            String body = objectMapper.writeValueAsString(new RelayMessage(userId, payload));
            redisTemplate.convertAndSend(InstanceIdentity.pushChannel(targetInstance), body);
        } catch (RuntimeException e) {
            log.warn("跨实例 WS 推送失败: userId={}, target={}", userId, targetInstance, e);
        }
    }

    /**
     * 接收本实例频道上的转发帧并投递到本地会话。
     *
     * @param message Redis 消息
     * @param pattern 匹配模式（未使用）
     */
    @Override
    public void onMessage(Message message, byte[] pattern) {
        if (!enabled) {
            return;
        }
        try {
            String body = new String(message.getBody(), StandardCharsets.UTF_8);
            RelayMessage relay = objectMapper.readValue(body, RelayMessage.class);
            if (relay.userId() == null || relay.payload() == null) {
                return;
            }
            registry.sendPayload(relay.userId(), relay.payload());
        } catch (RuntimeException e) {
            log.warn("跨实例 WS 推送解析失败", e);
        }
    }

    /**
     * 频道消息体：用户ID + 帧文本。
     *
     * @param userId  目标用户ID
     * @param payload 已序列化的帧文本
     */
    public record RelayMessage(Long userId, String payload) {
    }
}
