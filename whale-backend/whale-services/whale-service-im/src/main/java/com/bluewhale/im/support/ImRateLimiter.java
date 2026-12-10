package com.bluewhale.im.support;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;

/**
 * 基于 Redis 计数的固定窗口限流器。
 *
 * <p>窗口键由调用方拼入「业务标识 + 时间片」，因此每个窗口一个键，过期即自然清零，
 * 不需要额外清理。计数首次写入时设置 TTL，避免异常路径留下永不过期的键。</p>
 *
 * <p><b>Redis 不可用时放行</b>：限流用于防刷，不能让限流组件的故障把正常业务拖垮；
 * 与机器人提问限流保持同一降级口径。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ImRateLimiter {

    /** 计数键前缀（REQ-ARCH-004 命名：whale:域:用途:标识） */
    private static final String KEY_PREFIX = "whale:im:rate:";

    private final StringRedisTemplate redisTemplate;

    /**
     * 尝试获取一次配额。
     *
     * @param scene  限流场景（拼入键，便于区分与排查）
     * @param subject 限流对象（用户ID / 会话ID 等）
     * @param window 时间片标识（如秒级时间戳、日期），调用方负责保证同窗口内一致
     * @param limit   窗口内允许次数；小于等于 0 表示不限
     * @param ttl     键过期时间，应覆盖窗口长度
     * @return 允许本次请求返回 {@code true}
     */
    public boolean tryAcquire(String scene, String subject, String window, int limit, Duration ttl) {
        if (limit <= 0) {
            return true;
        }
        String key = KEY_PREFIX + scene + ":" + subject + ":" + window;
        try {
            Long count = redisTemplate.opsForValue().increment(key);
            if (count != null && count == 1L) {
                redisTemplate.expire(key, ttl);
            }
            return count == null || count <= limit;
        } catch (RuntimeException e) {
            log.warn("限流计数失败，按放行处理: key={}", key, e);
            return true;
        }
    }
}
