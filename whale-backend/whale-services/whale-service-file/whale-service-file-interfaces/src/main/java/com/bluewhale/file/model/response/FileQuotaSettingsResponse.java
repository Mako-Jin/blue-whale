package com.bluewhale.file.model.response;

import lombok.Data;

import java.io.Serializable;

/**
 * 当前租户的生效配额设置响应。
 *
 * @author BlueWhale
 */
@Data
public class FileQuotaSettingsResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 租户 ID；无租户上下文时为 {@code null} */
    private Long tenantId;

    private Long tenantBytes;
    private Long bucketBytes;

    /** 设置来源：GLOBAL（全局默认）或 OVERRIDE（租户覆盖） */
    private String source;
}
