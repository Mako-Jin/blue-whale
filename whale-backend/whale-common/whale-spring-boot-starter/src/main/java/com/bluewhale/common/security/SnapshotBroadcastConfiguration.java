package com.bluewhale.common.security;

import org.redisson.api.RedissonClient;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;

/**
 * 快照刷新广播自动配置：仅在类路径存在 Redisson 时装配 {@link SnapshotBroadcast}。
 *
 * <p>独立于权限与 ABAC 自动配置，避免在未引入 Redisson 的服务里解析
 * {@code RedissonClient} 类型导致启动失败。</p>
 *
 * @author BlueWhale
 */
@AutoConfiguration
@ConditionalOnClass(name = "org.redisson.api.RedissonClient")
public class SnapshotBroadcastConfiguration {

    /**
     * Redisson 广播实现
     *
     * @param redissonClient Redisson 客户端
     * @return 广播实现
     */
    @Bean
    @ConditionalOnMissingBean(SnapshotBroadcast.class)
    public SnapshotBroadcast snapshotBroadcast(RedissonClient redissonClient) {
        return new RedissonSnapshotBroadcast(redissonClient);
    }
}
