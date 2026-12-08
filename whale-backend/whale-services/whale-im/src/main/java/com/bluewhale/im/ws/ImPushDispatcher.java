package com.bluewhale.im.ws;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * 路由感知的 WS 帧分发器。
 *
 * <p>先投本地：目标用户在当前实例有连接就直接推；没有连接则查路由表，
 * 命中远端实例就定向转发。这样单实例部署零额外开销，多实例部署也不会退化成广播。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ImPushDispatcher {

    private final WsSessionRegistry registry;

    private final WsRouteTable routeTable;

    private final WsPushRelay relay;

    private final ObjectMapper objectMapper;

    /**
     * 向单个用户推送帧。
     *
     * @param userId 用户ID
     * @param frame  帧对象
     */
    public void send(Long userId, Map<String, Object> frame) {
        send(List.of(userId), frame);
    }

    /**
     * 向多个用户推送同一帧（序列化一次）。
     *
     * @param userIds 用户ID集合
     * @param frame   帧对象
     */
    public void send(Collection<Long> userIds, Map<String, Object> frame) {
        if (userIds == null || userIds.isEmpty() || frame == null) {
            return;
        }
        String payload;
        try {
            payload = objectMapper.writeValueAsString(frame);
        } catch (RuntimeException e) {
            log.warn("WS 帧序列化失败", e);
            return;
        }
        for (Long userId : userIds) {
            if (userId == null) {
                continue;
            }
            if (registry.hasSessions(userId)) {
                registry.sendPayload(userId, payload);
                continue;
            }
            String target = routeTable.lookup(userId);
            if (target != null) {
                relay.relay(userId, target, payload);
            }
        }
    }
}
