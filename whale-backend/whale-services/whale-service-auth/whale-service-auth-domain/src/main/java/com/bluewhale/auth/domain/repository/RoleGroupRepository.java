package com.bluewhale.auth.domain.repository;

import com.bluewhale.auth.domain.aggregate.RoleGroupAggregate;

import java.util.List;
import java.util.Optional;

/**
 * RoleGroup 聚合仓储端口。
 *
 * <p>角色组成员通过 {@code sys_role.group_id} 归属，成员维护由 {@link #replaceRoles} 全量覆盖。
 * 所有查询显式带租户 ID，便于登录前/跨租户编排场景使用。</p>
 *
 * @author BlueWhale
 */
public interface RoleGroupRepository {

    /**
     * 查询租户下全部角色组（按排序号升序、ID 升序）
     *
     * @param tenantId 租户 ID
     * @return 角色组列表
     */
    List<RoleGroupAggregate> listByTenant(Long tenantId);

    /**
     * 按 ID 查询租户内角色组
     *
     * @param tenantId 租户 ID
     * @param id 角色组 ID
     * @return 角色组；不存在或不属于该租户时返回空
     */
    Optional<RoleGroupAggregate> findById(Long tenantId, Long id);

    /**
     * 判断租户内角色组编码是否已存在
     *
     * @param tenantId 租户 ID
     * @param groupCode 角色组编码
     * @return 已存在返回 true
     */
    boolean existsByCode(Long tenantId, String groupCode);

    /**
     * 保存角色组（无 ID 新增，有 ID 更新）
     *
     * @param group 角色组聚合
     * @return 回填主键后的聚合
     */
    RoleGroupAggregate save(RoleGroupAggregate group);

    /**
     * 删除角色组（逻辑删除）
     *
     * @param tenantId 租户 ID
     * @param id 角色组 ID
     */
    void deleteById(Long tenantId, Long id);

    /**
     * 统计组内角色数
     *
     * @param tenantId 租户 ID
     * @param groupId 角色组 ID
     * @return 角色数
     */
    long countRoles(Long tenantId, Long groupId);

    /**
     * 查询组内角色 ID 列表
     *
     * @param tenantId 租户 ID
     * @param groupId 角色组 ID
     * @return 角色 ID 列表
     */
    List<Long> listRoleIds(Long tenantId, Long groupId);

    /**
     * 全量覆盖组内角色：先将该组现有角色置为未分组，再把给定角色挂到该组
     *
     * @param tenantId 租户 ID
     * @param groupId 角色组 ID
     * @param roleIds 目标角色 ID 列表（空表示清空）
     */
    void replaceRoles(Long tenantId, Long groupId, List<Long> roleIds);
}
