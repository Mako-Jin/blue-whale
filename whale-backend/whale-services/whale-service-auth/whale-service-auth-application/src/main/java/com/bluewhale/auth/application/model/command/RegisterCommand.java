package com.bluewhale.auth.application.model.command;

/**
 * 自助注册命令：承载租户前台「注册账号」用例的输入参数。
 *
 * <p>租户编码为空时由后端回落默认租户；口令强度与用户名唯一性由应用层校验。</p>
 *
 * @param tenantCode 租户编码（可空，空表示默认租户）
 * @param username 用户名
 * @param rawPassword 明文口令
 * @param nickname 昵称（可空，缺省使用用户名）
 * @param email 邮箱（可空）
 * @param captchaId 验证码 ID（租户开启验证码时必填）
 * @param captchaAnswer 验证码答案（租户开启验证码时必填）
 * @author BlueWhale
 */
public record RegisterCommand(String tenantCode, String username, String rawPassword,
                              String nickname, String email, String captchaId, String captchaAnswer) {
}
