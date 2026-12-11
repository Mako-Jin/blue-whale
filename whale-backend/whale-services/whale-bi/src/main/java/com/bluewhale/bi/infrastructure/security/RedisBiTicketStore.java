package com.bluewhale.bi.infrastructure.security;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.security.BiTicketStore;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

/**
 * 基于 Redis 的嵌入票据 / nonce / 限流存储。
 *
 * <p><b>失败关闭</b>：Redis 异常一律转 {@code TICKET_STORE_UNAVAILABLE}，
 * 不做进程内兜底——单机内存票据在多实例部署下会造成票据串实例失效与审计断链。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RedisBiTicketStore implements BiTicketStore {

    /** 票据键前缀 */
    private static final String TICKET_PREFIX = "whale:bi:ticket:";

    /** nonce 键前缀 */
    private static final String NONCE_PREFIX = "whale:bi:nonce:";

    /** 限流键前缀（滑动窗口，ZSET 存储请求时间戳） */
    private static final String RATE_PREFIX = "whale:bi:rate:sliding:";

    private final StringRedisTemplate redisTemplate;

    @Override
    public void putTicket(String ticket, String payloadJson, long ttlSeconds) {
        try {
            redisTemplate.opsForValue().set(TICKET_PREFIX + ticket, payloadJson,
                    Duration.ofSeconds(Math.max(1L, ttlSeconds)));
        } catch (DataAccessException exception) {
            throw unavailable("写入票据", exception);
        }
    }

    @Override
    public Optional<String> getTicket(String ticket) {
        try {
            return Optional.ofNullable(redisTemplate.opsForValue().get(TICKET_PREFIX + ticket));
        } catch (DataAccessException exception) {
            throw unavailable("读取票据", exception);
        }
    }

    @Override
    public boolean reserveNonce(String scopeKey, String nonce, long ttlSeconds) {
        try {
            Boolean first = redisTemplate.opsForValue().setIfAbsent(NONCE_PREFIX + scopeKey + ":" + nonce, "1",
                    Duration.ofSeconds(Math.max(1L, ttlSeconds)));
            return Boolean.TRUE.equals(first);
        } catch (DataAccessException exception) {
            throw unavailable("占用 nonce", exception);
        }
    }

    @Override
    public long increaseRate(String scopeKey, long windowSeconds) {
        long window = Math.max(1L, windowSeconds);
        long now = System.currentTimeMillis();
        long windowStart = now - window * 1000L;
        String key = RATE_PREFIX + scopeKey;
        try {
            // 滑动窗口：先清理窗口外的请求，再记录本次请求，计数即为窗口内请求数
            redisTemplate.opsForZSet().removeRangeByScore(key, 0, windowStart);
            redisTemplate.opsForZSet().add(key, now + ":" + UUID.randomUUID(), now);
            Long count = redisTemplate.opsForZSet().zCard(key);
            redisTemplate.expire(key, Duration.ofSeconds(window + 1));
            return count == null ? 1L : count;
        } catch (DataAccessException exception) {
            throw unavailable("限流计数", exception);
        }
    }

    /**
     * 统一转换为「存储不可用」业务异常。
     *
     * @param action 动作
     * @param exception 原始异常
     * @return 业务异常
     */
    private RuntimeException unavailable(String action, DataAccessException exception) {
        log.error("BI 嵌入存储不可用：action={}", action, exception);
        return BiErrorCode.exception(BiErrorCode.TICKET_STORE_UNAVAILABLE);
    }
}
