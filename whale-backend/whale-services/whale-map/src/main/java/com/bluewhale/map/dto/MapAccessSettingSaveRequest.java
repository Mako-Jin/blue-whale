package com.bluewhale.map.dto;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 调用方 IP 白名单保存请求。
 *
 * <p>每行一个 IP 或 CIDR 网段，空表示不限制。</p>
 *
 * @author BlueWhale
 */
@Data
public class MapAccessSettingSaveRequest {

    /** IP/CIDR 白名单文本 */
    @Size(max = 4000)
    private String ipWhitelist;
}
