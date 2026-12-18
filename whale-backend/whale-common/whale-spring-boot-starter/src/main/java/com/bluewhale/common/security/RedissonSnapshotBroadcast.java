package com.bluewhale.common.security;

import org.redisson.api.RTopic;
import org.redisson.api.RedissonClient;

import java.util.function.Consumer;

/**
 * 基于 Redisson RTopic 的快照刷新广播实现。
 *
 * <p>仅在类路径存在 Redisson 且容器中有 {@link RedissonClient} 时装配。</p>
 *
 * @author BlueWhale
 */
public class RedissonSnapshotBroadcast implements SnapshotBroadcast {

    private final RedissonClient redissonClient;

    /**
     * 构造广播实现
     *
     * @param redissonClient Redisson 客户端
     */
    public RedissonSnapshotBroadcast(RedissonClient redissonClient) {
        this.redissonClient = redissonClient;
    }

    @Override
    public Handle subscribe(String topicName, Consumer<String> onMessage) {
        RTopic topic = redissonClient.getTopic(topicName);
        Integer listenerId = topic.addListener(String.class, (channel, message) -> onMessage.accept(message));
        return () -> {
            try {
                topic.removeListener(listenerId);
            } catch (RuntimeException ignored) {
                // 取消订阅失败不影响停机
            }
        };
    }
}
