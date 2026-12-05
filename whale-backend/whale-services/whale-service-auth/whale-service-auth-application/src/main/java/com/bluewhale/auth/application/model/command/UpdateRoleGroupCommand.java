package com.bluewhale.auth.application.model.command;

/**
 * 编辑角色组命令（编码不可修改）
 *
 * @param groupName 名称
 * @param description 描述
 * @param sortNo 排序号
 * @param status 状态
 * @author BlueWhale
 */
public record UpdateRoleGroupCommand(String groupName, String description,
                                     Integer sortNo, Integer status) {
}
