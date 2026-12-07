package com.bluewhale.im.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link MessageSeqAllocator} 单元测试：Redis 正常路径与不可用降级路径。
 *
 * @author BlueWhale
 */
class MessageSeqAllocatorTest {

    private static final long CONVERSATION_ID = 100L;

    private final StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);

    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> valueOperations = mock(ValueOperations.class);

    private final MessageSeqAllocator allocator = new MessageSeqAllocator(redisTemplate);

    @Test
    @DisplayName("next：Redis 可用时以 INCR 结果为准")
    void shouldUseRedisIncrement() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment(anyString())).thenReturn(7L);

        assertEquals(7L, allocator.next(CONVERSATION_ID, 3L));
    }

    @Test
    @DisplayName("next：INCR 返回空值时降级为库内序号 + 1")
    void shouldFallbackWhenIncrementIsNull() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment(anyString())).thenReturn(null);

        assertEquals(4L, allocator.next(CONVERSATION_ID, 3L));
    }

    @Test
    @DisplayName("next：Redis 连接失败时降级为库内序号 + 1")
    void shouldFallbackWhenRedisDown() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment(anyString())).thenThrow(new RedisConnectionFailureException("down"));

        assertEquals(4L, allocator.next(CONVERSATION_ID, 3L));
    }

    @Test
    @DisplayName("next：计数器落后于库内游标时校正到游标之后，不吐出已占用序号")
    void shouldCorrectLaggingCounter() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        /* Redis 丢过数据或库从备份回滚：INCR 拿到的是已被占用的 2 */
        when(valueOperations.increment(anyString())).thenReturn(2L);

        assertEquals(4L, allocator.next(CONVERSATION_ID, 3L));
        verify(valueOperations).set(anyString(), eq("4"));
    }
}
