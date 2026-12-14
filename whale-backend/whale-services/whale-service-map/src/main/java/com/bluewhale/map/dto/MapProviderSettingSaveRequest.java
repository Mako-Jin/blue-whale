package com.bluewhale.map.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 供应商接入配置保存请求。
 *
 * <p>{@code apiKey} 留空表示不修改已有 Key；首次配置且留空时回落到环境变量。</p>
 *
 * @author BlueWhale
 */
@Data
public class MapProviderSettingSaveRequest {

    /** 新的服务端 Key（留空=不修改） */
    @Size(max = 128)
    private String apiKey;

    /** 接口基址（留空=沿用原值） */
    @Size(max = 255)
    private String baseUrl;

    /** 月度配额上限（0 表示不限） */
    @Min(0)
    private Integer monthlyQuota;

    /** 状态：1 启用 / 0 停用 */
    @Min(0)
    @Max(1)
    private Integer status;
}
