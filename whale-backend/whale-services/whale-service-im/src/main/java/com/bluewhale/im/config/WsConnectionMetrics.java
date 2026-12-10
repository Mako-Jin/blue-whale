package com.bluewhale.im.config;

import com.bluewhale.im.world.WorldSessionRegistry;
import com.bluewhale.im.ws.WsSessionRegistry;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * WS 在线连接数指标绑定。
 *
 * <p>聊天通道与世界频道是两个独立注册表，按 {@code endpoint} 标签区分；
 * 用 Gauge 直接读取注册表实时值，不额外维护计数器，避免加减不平衡。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class WsConnectionMetrics {

    /** 聊天 WebSocket 端点标签 */
    private static final String ENDPOINT_CHAT = "/im/ws";

    /** 世界频道 WebSocket 端点标签 */
    private static final String ENDPOINT_WORLD = "/im/world";

    private final MeterRegistry registry;

    private final WsSessionRegistry chatRegistry;

    private final WorldSessionRegistry worldRegistry;

    /**
     * 注册两个通道的连接数 Gauge。
     */
    @PostConstruct
    void bind() {
        Gauge.builder("im.ws.connections", chatRegistry, WsSessionRegistry::activeConnections)
                .tag("endpoint", ENDPOINT_CHAT)
                .register(registry);
        Gauge.builder("im.ws.connections", worldRegistry, WorldSessionRegistry::activeConnections)
                .tag("endpoint", ENDPOINT_WORLD)
                .register(registry);
    }
}
