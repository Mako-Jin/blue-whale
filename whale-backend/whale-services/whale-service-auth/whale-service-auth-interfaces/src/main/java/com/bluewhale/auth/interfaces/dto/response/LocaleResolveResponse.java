package com.bluewhale.auth.interfaces.dto.response;

import lombok.Data;

import java.io.Serializable;

/**
 * 用户语言解析结果项
 *
 * @author BlueWhale
 */
@Data
public class LocaleResolveResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 用户 ID */
    private Long userId;

    /** 生效语言：{@code zh-CN} / {@code en-US} */
    private String locale;
}
