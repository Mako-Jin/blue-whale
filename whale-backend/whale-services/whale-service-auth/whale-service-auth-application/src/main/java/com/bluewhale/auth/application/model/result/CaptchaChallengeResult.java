package com.bluewhale.auth.application.model.result;

/**
 * 注册验证码挑战结果：前端展示题目并回传 ID 与答案。
 *
 * @param captchaId 验证码 ID（一次性）
 * @param question 算术题目，如 {@code 3 + 7 = ?}
 * @param ttlSeconds 有效期（秒）
 * @author BlueWhale
 */
public record CaptchaChallengeResult(String captchaId, String question, long ttlSeconds) {
}
