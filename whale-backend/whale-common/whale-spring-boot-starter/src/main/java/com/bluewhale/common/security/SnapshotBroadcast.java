package com.bluewhale.common.security;

import java.util.function.Consumer;

/**
 * 快照刷新广播抽象（可选实现，统一承载资源快照与 ABAC 策略快照的跨实例刷新通知）。
 *
 * <p>Redisson 在 starter 中是 optional 依赖：使用方未引入时由
 * {@link SnapshotBroadcastConfiguration} 不装配实现，各快照持有者退化为仅靠启动加载与定时刷新，
 * 避免类路径缺少 {@code RedissonClient} 导致服务启动失败。</p>
 *
 * @author BlueWhale
 */
public interface SnapshotBroadcast {

    /**
     * 订阅主题，收到消息时回调
     *
     * @param topicName 主题名
     * @param onMessage 消息回调
     * @return 订阅句柄（用于取消订阅）
     */
    Handle subscribe(String topicName, Consumer<String> onMessage);

    /**
     * 订阅句柄
     */
    interface Handle {

        /**
         * 取消订阅（幂等）
         */
        void unsubscribe();
    }
}
