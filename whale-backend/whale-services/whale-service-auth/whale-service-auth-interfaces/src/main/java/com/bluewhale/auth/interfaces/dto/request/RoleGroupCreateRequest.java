package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 新建角色组请求
 *
 * @author BlueWhale
 */
@Data
public class RoleGroupCreateRequest {

    @NotBlank(message = "{validation.auth.role-group.code-required}")
    @Size(max = 64, message = "{validation.auth.role-group.code-size}")
    private String groupCode;

    @NotBlank(message = "{validation.auth.role-group.name-required}")
    @Size(max = 128, message = "{validation.auth.role-group.name-size}")
    private String groupName;

    private String description;
    private Integer sortNo;
    private Integer status;
}
