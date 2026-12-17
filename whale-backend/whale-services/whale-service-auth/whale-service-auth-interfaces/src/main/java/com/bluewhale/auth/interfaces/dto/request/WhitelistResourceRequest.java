package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 资源加入白名单请求。
 *
 * @author BlueWhale
 */
@Data
public class WhitelistResourceRequest {

    /** 放行原因（必填） */
    @NotBlank(message = "{validation.auth.resource.remark-required}")
    @Size(max = 255, message = "{validation.auth.resource.remark-size}")
    private String remark;
}
