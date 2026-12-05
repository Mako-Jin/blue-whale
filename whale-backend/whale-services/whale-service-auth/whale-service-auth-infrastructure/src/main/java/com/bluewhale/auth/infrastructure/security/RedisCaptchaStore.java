package com.bluewhale.auth.infrastructure.security;

import com.bluewhale.auth.application.port.CaptchaStore;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.util.concurrent.TimeUnit;

/**
 * 基于 Redis 的注册验证码存储。
 *
 * <p>键 {@code whale:auth:register-captcha:{captchaId}}，值为正确答案，按签发时的
 * TTL 自动过期；校验成功后立即删除，保证一次性使用。存储不可用时写入输出告警、
 * 校验按失败处理（fail-closed），避免验证码防线在 Redis 抖动期间被绕过。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class RedisCaptchaStore implements CaptchaStore {

    /** 键前缀 */
    private static final String KEY_PREFIX = "whale:auth:register-captcha:";

    /** Redis 字符串模板 */
    private final StringRedisTemplate redisTemplate;

    /**
     * 构造注册验证码存储
     *
     * @param redisTemplate Redis 字符串模板
     */
    public RedisCaptchaStore(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * 保存验证码答案
     *
     * @param captchaId 验证码 ID
     * @param answer 正确答案
     * @param ttlSeconds 有效期（秒）
     */
    @Override
    public void save(String captchaId, String answer, long ttlSeconds) {
        try {
            redisTemplate.opsForValue().set(KEY_PREFIX + captchaId, answer, ttlSeconds, TimeUnit.SECONDS);
        } catch (RuntimeException ex) {
            log.warn("注册验证码写入失败（Redis 不可用）: captchaId={}", captchaId, ex);
        }
    }

    /**
     * 校验并消费验证码
     *
     * @param captchaId 验证码 ID
     * @param answer 用户提交的答案
     * @return 校验通过返回 true
     */
    @Override
    public boolean verifyAndConsume(String captchaId, String answer) {
        String key = KEY_PREFIX + captchaId;
        try {
            String expected = redisTemplate.opsForValue().get(key);
            if (expected == null || !expected.equals(answer)) {
                return false;
            }
            return Boolean.TRUE.equals(redisTemplate.delete(key));
        } catch (RuntimeException ex) {
            log.warn("注册验证码校验失败（Redis 不可用），按校验失败处理: captchaId={}", captchaId, ex);
            return false;
        }
    }
}
