package com.bluewhale.bi.infrastructure.cache;

import com.bluewhale.bi.domain.cache.BiRenderCache;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Optional;

/**
 * 基于 Redis 的渲染缓存实现。
 *
 * <p><b>失败开放</b>：与票据存储相反，缓存故障只降级为「未命中」，不影响取数；
 * 因此这里吞掉 Redis 异常并记告警日志。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class RedisBiRenderCache implements BiRenderCache {

    /** 缓存键前缀 */
    private static final String KEY_PREFIX = "whale:bi:render:";

    private final StringRedisTemplate redisTemplate;

    @Override
    public Optional<String> get(String key) {
        try {
            return Optional.ofNullable(redisTemplate.opsForValue().get(KEY_PREFIX + key));
        } catch (DataAccessException exception) {
            log.warn("BI 渲染缓存读取失败，降级为未命中：key={}", key, exception);
            return Optional.empty();
        }
    }

    @Override
    public void put(String key, String value, long ttlSeconds) {
        try {
            redisTemplate.opsForValue().set(KEY_PREFIX + key, value,
                    Duration.ofSeconds(Math.max(1L, ttlSeconds)));
        } catch (DataAccessException exception) {
            log.warn("BI 渲染缓存写入失败，已忽略：key={}", key, exception);
        }
    }
}
