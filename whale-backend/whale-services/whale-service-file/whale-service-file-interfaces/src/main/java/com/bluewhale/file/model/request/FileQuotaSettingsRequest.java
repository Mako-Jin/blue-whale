package com.bluewhale.file.model.request;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.io.Serializable;

/**
 * 租户配额设置请求：只操作当前租户上下文。
 *
 * @author BlueWhale
 */
@Data
public class FileQuotaSettingsRequest implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 租户配额字节数；{@code <=0} 表示不限 */
    @NotNull(message = "租户配额不能为空")
    private Long tenantBytes;

    /** 单桶配额字节数；{@code <=0} 表示不限 */
    @NotNull(message = "单桶配额不能为空")
    private Long bucketBytes;
}
