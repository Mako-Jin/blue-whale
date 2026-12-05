package com.bluewhale.auth.interfaces.dto.response;

import lombok.Data;

import java.io.Serializable;

/**
 * 自助注册响应：不返回令牌，客户端注册成功后需再走登录接口。
 *
 * @author BlueWhale
 */
@Data
public class RegisterResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long userId;
    private String username;
    private String nickname;
    private String tenantCode;
}
