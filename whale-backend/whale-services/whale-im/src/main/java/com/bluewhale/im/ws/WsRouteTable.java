package com.bluewhale.im.ws;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * WS 用户路由表：记录「用户当前连在哪个实例」。
 *
 * <p>连接建立与每次心跳时写入/续期 {@code whale:im:ws:route:{userId} = instanceId}，
 * 最后一个连接断开时删除。广播时本地没有该用户会话，就查这张表把帧定向转发到目标实例，
 * 而不是向所有实例广播（N 个实例 × M 条消息会放大成 N×M 次投递）。</p>
 *
 * <p>路由只是「尽力而为」的加速信息：Redis 不可用时返回 {@code null}，
 * 调用方退回本地投递，消息本身仍以数据库为准，客户端可补拉。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class WsRouteTable {

    /** 路由键前缀（REQ-ARCH-004 命名：whale:域:用途:标识） */
    private static final String KEY_PREFIX = "whale:im:ws:route:";

    private final StringRedisTemplate redisTemplate;

    private final InstanceIdentity identity;

    private final long routeTtlSeconds;

    /**
     * 构造路由表。
     *
     * @param redisTemplate   Redis 客户端
     * @param identity        当前实例标识
     * @param routeTtlSeconds 路由有效期（秒），需大于心跳间隔
     */
    public WsRouteTable(StringRedisTemplate redisTemplate, InstanceIdentity identity,
                        @Value("${whale.im.ws.route-ttl-seconds:120}") long routeTtlSeconds) {
        this.redisTemplate = redisTemplate;
        this.identity = identity;
        this.routeTtlSeconds = routeTtlSeconds;
    }

    /**
     * 登记或续期路由。
     *
     * @param userId 用户ID
     */
    public void register(Long userId) {
        if (userId == null) {
            return;
        }
        try {
            redisTemplate.opsForValue().set(KEY_PREFIX + userId, identity.instanceId(),
                    Duration.ofSeconds(routeTtlSeconds));
        } catch (RuntimeException e) {
            log.warn("WS 路由登记失败: userId={}", userId, e);
        }
    }

    /**
     * 删除路由；只有当前实例仍是持有者时才删，避免误删用户在新实例上的连接。
     *
     * @param userId 用户ID
     */
    public void unregister(Long userId) {
        if (userId == null) {
            return;
        }
        String key = KEY_PREFIX + userId;
        try {
            String current = redisTemplate.opsForValue().get(key);
            if (identity.instanceId().equals(current)) {
                redisTemplate.delete(key);
            }
        } catch (RuntimeException e) {
            log.warn("WS 路由删除失败: userId={}", userId, e);
        }
    }

    /**
     * 查询用户所在实例。
     *
     * @param userId 用户ID
     * @return 实例ID；用户不在线或 Redis 不可用时返回 {@code null}
     */
    public String lookup(Long userId) {
        try {
            return redisTemplate.opsForValue().get(KEY_PREFIX + userId);
        } catch (RuntimeException e) {
            log.warn("WS 路由查询失败: userId={}", userId, e);
            return null;
        }
    }
}
