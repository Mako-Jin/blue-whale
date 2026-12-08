package com.bluewhale.im.ws;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;

/**
 * 跨实例 WS 推送订阅配置。
 *
 * <p>每个实例只订阅自己的定向频道，连接中断由容器内置的重连机制恢复；
 * 关闭 {@code whale.im.ws.relay-enabled} 时不注册容器，保持单实例行为。</p>
 *
 * @author BlueWhale
 */
@Configuration
public class WsRelayConfig {

    /**
     * 订阅本实例的定向推送频道。
     *
     * @param connectionFactory Redis 连接工厂
     * @param relay             推送中继
     * @param identity          当前实例标识
     * @return 监听容器
     */
    @Bean
    @ConditionalOnProperty(prefix = "whale.im.ws", name = "relay-enabled", havingValue = "true",
            matchIfMissing = true)
    public RedisMessageListenerContainer imWsPushContainer(RedisConnectionFactory connectionFactory,
                                                           WsPushRelay relay,
                                                           InstanceIdentity identity) {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        container.setRecoveryInterval(5000L);
        container.addMessageListener(relay, new ChannelTopic(identity.selfPushChannel()));
        return container;
    }
}
