package com.bluewhale.auth.interfaces.dto.response;

import lombok.Data;

import java.io.Serializable;

/**
 * 注册验证码挑战响应。
 *
 * @author BlueWhale
 */
@Data
public class CaptchaResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 验证码 ID（一次性，注册时回传） */
    private String captchaId;

    /** 算术题目，如 {@code 3 + 7 = ?} */
    private String question;

    /** 有效期（秒） */
    private long ttlSeconds;
}
