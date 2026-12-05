package com.bluewhale.auth.interfaces.dto.response;

import lombok.Data;

import java.io.Serializable;

/**
 * 租户注册策略响应：登录页据此决定是否展示注册入口。
 *
 * @author BlueWhale
 */
@Data
public class RegistrationPolicyResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    private String tenantCode;
    private String tenantName;
    /** 是否允许自助注册 */
    private boolean selfRegisterEnabled;
    /** 注册是否要求验证码 */
    private boolean captchaEnabled;
}
