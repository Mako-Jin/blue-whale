package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * 变更资源对外可见级别请求。
 *
 * @author BlueWhale
 */
@Data
public class ChangeResourceVisibilityRequest {

    /** 可见级别：INTERNAL 仅内部联调 / EXTERNAL 对外可调用 */
    @NotBlank(message = "{validation.auth.resource.visibility-required}")
    @Pattern(regexp = "^(INTERNAL|EXTERNAL)$", message = "{validation.auth.resource.visibility-pattern}")
    private String visibility;
}
