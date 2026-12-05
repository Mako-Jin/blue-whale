package com.bluewhale.auth.interfaces.dto.request;

import lombok.Data;

import java.util.List;

/**
 * 设置角色组成员请求（全量覆盖）
 *
 * @author BlueWhale
 */
@Data
public class AssignRoleGroupRolesRequest {

    /** 角色 ID 列表，空表示清空组内角色 */
    private List<Long> roleIds;
}
