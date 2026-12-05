package com.bluewhale.auth.application.model.result;

/**
 * 自助注册结果：仅返回非敏感身份信息，登录令牌仍需重新走登录接口获取。
 *
 * @param userId 新用户 ID
 * @param username 用户名
 * @param nickname 昵称
 * @param tenantCode 租户编码
 * @author BlueWhale
 */
public record RegisterResult(Long userId, String username, String nickname, String tenantCode) {
}
