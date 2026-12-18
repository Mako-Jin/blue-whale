package com.bluewhale.auth.domain.event;

/**
 * 数据策略聚合领域事件（ABAC-M1）。
 *
 * <p>策略新建 / 更新 / 删除后发布，事务提交后由基础设施层向 {@code auth:abac-policy:refresh}
 * 广播，触发各业务服务刷新本地策略快照。</p>
 *
 * @param policyId 策略聚合主键
 * @param changeType 变更类型
 * @param occurredAt 事件发生时间（epoch 毫秒）
 * @author BlueWhale
 */
public record AbacPolicyDomainEvent(Long policyId, ChangeType changeType, long occurredAt)
        implements AuthDomainEvent {

    /**
     * 获取聚合根标识
     *
     * @return 策略聚合主键
     */
    @Override
    public Long aggregateId() {
        return policyId;
    }
}
