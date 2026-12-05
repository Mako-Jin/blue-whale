package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 编辑角色组请求（编码不可修改）
 *
 * @author BlueWhale
 */
@Data
public class RoleGroupUpdateRequest {

    @NotBlank(message = "{validation.auth.role-group.name-required}")
    @Size(max = 128, message = "{validation.auth.role-group.name-size}")
    private String groupName;

    private String description;
    private Integer sortNo;
    private Integer status;
}
