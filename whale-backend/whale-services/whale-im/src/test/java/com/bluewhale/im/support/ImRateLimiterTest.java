package com.bluewhale.im.support;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ImRateLimiter} 单元测试：窗口计数、首次设 TTL、Redis 故障放行。
 *
 * @author BlueWhale
 */
class ImRateLimiterTest {

    private final StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);

    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> valueOperations = mock(ValueOperations.class);

    private final ImRateLimiter limiter = new ImRateLimiter(redisTemplate);

    private static final Duration TTL = Duration.ofSeconds(2);

    /**
     * 绑定值操作桩。
     */
    @BeforeEach
    void setUp() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
    }

    @Test
    @DisplayName("窗口内未超限时放行")
    void shouldAllowBelowLimit() {
        when(valueOperations.increment(anyString())).thenReturn(3L);

        assertTrue(limiter.tryAcquire("message:conv", "1:2", "100", 10, TTL));
    }

    @Test
    @DisplayName("窗口内超限时拒绝")
    void shouldRejectOverLimit() {
        when(valueOperations.increment(anyString())).thenReturn(11L);

        assertFalse(limiter.tryAcquire("message:conv", "1:2", "100", 10, TTL));
    }

    @Test
    @DisplayName("首次计数时设置过期，避免异常路径留下永不过期的键")
    void shouldExpireOnFirstCount() {
        when(valueOperations.increment(anyString())).thenReturn(1L);

        limiter.tryAcquire("message:user", "7", "100", 10, TTL);

        verify(redisTemplate).expire(anyString(), any(Duration.class));
    }

    @Test
    @DisplayName("非首次计数不重复设置过期")
    void shouldNotExpireAgain() {
        when(valueOperations.increment(anyString())).thenReturn(2L);

        limiter.tryAcquire("message:user", "7", "100", 10, TTL);

        verify(redisTemplate, never()).expire(anyString(), any(Duration.class));
    }

    @Test
    @DisplayName("Redis 异常时降级放行，不阻断主链路")
    void shouldAllowWhenRedisFails() {
        when(valueOperations.increment(anyString())).thenThrow(new IllegalStateException("redis down"));

        assertTrue(limiter.tryAcquire("message:user", "7", "100", 10, TTL));
    }

    @Test
    @DisplayName("限额非正数时不限流且不访问 Redis")
    void shouldAllowAllWhenLimitDisabled() {
        assertTrue(limiter.tryAcquire("message:user", "7", "100", 0, TTL));
    }
}
