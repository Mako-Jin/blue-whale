package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

/**
 * 变更资源治理状态请求。
 *
 * @author BlueWhale
 */
@Data
public class ChangeResourceAccessModeRequest {

    /** 目标治理状态：PERMISSION / INTERNAL / UNGOVERNED（WHITELIST 走白名单接口） */
    @NotBlank(message = "{validation.auth.resource.access-mode-required}")
    @Pattern(regexp = "^(PERMISSION|INTERNAL|UNGOVERNED)$", message = "{validation.auth.resource.access-mode-pattern}")
    private String accessMode;
}
