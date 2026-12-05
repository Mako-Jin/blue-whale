package com.bluewhale.auth.application.model.command;

/**
 * 新建角色组命令
 *
 * @param groupCode 角色组编码（租户内唯一）
 * @param groupName 名称
 * @param description 描述
 * @param sortNo 排序号
 * @param status 状态
 * @author BlueWhale
 */
public record CreateRoleGroupCommand(String groupCode, String groupName, String description,
                                     Integer sortNo, Integer status) {
}
