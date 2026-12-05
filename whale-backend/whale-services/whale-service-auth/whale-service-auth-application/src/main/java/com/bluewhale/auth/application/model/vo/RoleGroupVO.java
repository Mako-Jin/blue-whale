package com.bluewhale.auth.application.model.vo;

import com.bluewhale.auth.domain.aggregate.RoleGroupAggregate;

/**
 * 角色组视图对象
 *
 * @param id 角色组 ID（字符串，避免前端 Long 精度丢失）
 * @param groupCode 编码
 * @param groupName 名称
 * @param description 描述
 * @param sortNo 排序号
 * @param status 状态（1 启用 / 0 停用）
 * @param roleCount 组内角色数
 * @author BlueWhale
 */
public record RoleGroupVO(String id, String groupCode, String groupName, String description,
                          Integer sortNo, Integer status, Long roleCount) {

    /**
     * 由聚合与角色数组装视图
     *
     * @param group 角色组聚合
     * @param roleCount 组内角色数
     * @return 视图对象
     */
    public static RoleGroupVO from(RoleGroupAggregate group, long roleCount) {
        return new RoleGroupVO(group.getId() == null ? null : String.valueOf(group.getId()),
                group.getGroupCode(), group.getGroupName(), group.getDescription(),
                group.getSortNo(), group.getStatus(), roleCount);
    }
}
