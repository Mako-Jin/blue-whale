package com.bluewhale.auth.domain.event;

/**
 * 角色组聚合领域事件（2026-12-05 增量）。
 *
 * <p>角色组新建 / 更新 / 删除 / 组内角色全量覆盖时发布，供审计事件流消费。
 * 角色组本身不直接承载用户授权，成员变更由 {@code sys_role.group_id} 维护，
 * 故不触发权限缓存失效。</p>
 *
 * @param groupId 角色组聚合主键
 * @param tenantId 租户 ID
 * @param changeType 变更类型
 * @param occurredAt 事件发生时间（epoch 毫秒）
 * @author BlueWhale
 */
public record RoleGroupDomainEvent(Long groupId, Long tenantId,
                                   ChangeType changeType, long occurredAt) implements AuthDomainEvent {

    /**
     * 获取聚合根标识
     *
     * @return 角色组聚合主键
     */
    @Override
    public Long aggregateId() {
        return groupId;
    }
}
