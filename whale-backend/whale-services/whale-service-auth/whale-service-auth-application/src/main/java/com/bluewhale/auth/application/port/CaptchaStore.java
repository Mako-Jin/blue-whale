package com.bluewhale.auth.application.port;

/**
 * 注册验证码存储端口：保存一次性验证码答案并提供原子校验消费。
 *
 * <p>实现需保证验证码只能成功使用一次；存储不可用时按校验失败处理（fail-closed），
 * 避免验证码防线在存储故障时被静默绕过。</p>
 *
 * @author BlueWhale
 */
public interface CaptchaStore {

    /**
     * 保存验证码答案
     *
     * @param captchaId 验证码 ID
     * @param answer 正确答案
     * @param ttlSeconds 有效期（秒）
     */
    void save(String captchaId, String answer, long ttlSeconds);

    /**
     * 校验并消费验证码：答案正确时删除该验证码，后续重复使用返回 false
     *
     * @param captchaId 验证码 ID
     * @param answer 用户提交的答案
     * @return 校验通过返回 true
     */
    boolean verifyAndConsume(String captchaId, String answer);
}
