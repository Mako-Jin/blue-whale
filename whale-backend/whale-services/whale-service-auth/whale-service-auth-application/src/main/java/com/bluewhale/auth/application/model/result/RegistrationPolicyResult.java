package com.bluewhale.auth.application.model.result;

/**
 * 租户注册策略结果：登录/注册页据 {@code selfRegisterEnabled} 决定是否展示注册入口，
 * 据 {@code captchaEnabled} 决定是否展示验证码。
 *
 * @param tenantCode 租户编码
 * @param tenantName 租户名称
 * @param selfRegisterEnabled 是否允许自助注册
 * @param captchaEnabled 注册是否要求验证码
 * @author BlueWhale
 */
public record RegistrationPolicyResult(String tenantCode, String tenantName,
                                       boolean selfRegisterEnabled, boolean captchaEnabled) {
}
