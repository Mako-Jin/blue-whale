package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 自助注册请求（登录前调用，免 JWT）。
 *
 * @author BlueWhale
 */
@Data
public class RegisterRequest {

    /** 租户编码，可空（空表示默认租户） */
    @Size(max = 64, message = "{validation.auth.user.username-size}")
    private String tenantCode;

    @NotBlank(message = "{validation.auth.user.username-required}")
    @Size(max = 64, message = "{validation.auth.user.username-size}")
    private String username;

    @NotBlank(message = "{validation.auth.user.password-required}")
    @Size(min = 6, max = 64, message = "{validation.auth.user.password-size}")
    private String password;

    @Size(max = 64, message = "{validation.auth.user.username-size}")
    private String nickname;

    private String email;

    /** 验证码 ID（租户开启验证码时必填） */
    private String captchaId;

    /** 验证码答案（租户开启验证码时必填） */
    private String captchaAnswer;
}
