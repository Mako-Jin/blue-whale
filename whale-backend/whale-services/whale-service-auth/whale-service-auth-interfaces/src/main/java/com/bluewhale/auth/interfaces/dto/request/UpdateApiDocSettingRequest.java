package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * 更新接口文档两态设置请求。
 *
 * @author BlueWhale
 */
@Data
public class UpdateApiDocSettingRequest {

    /** 文档模式：AUTO / EXTERNAL_ONLY / ALL */
    @NotBlank(message = "{validation.auth.resource.doc-mode-required}")
    @Pattern(regexp = "^(AUTO|EXTERNAL_ONLY|ALL)$", message = "{validation.auth.resource.doc-mode-pattern}")
    private String docMode;
}
