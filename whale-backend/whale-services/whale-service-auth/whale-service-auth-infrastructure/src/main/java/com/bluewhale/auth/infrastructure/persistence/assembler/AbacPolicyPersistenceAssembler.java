package com.bluewhale.auth.infrastructure.persistence.assembler;

import com.bluewhale.auth.domain.aggregate.AbacPolicyAggregate;
import com.bluewhale.auth.infrastructure.persistence.po.SysAbacPolicyPo;

/**
 * 数据策略聚合与持久化对象装配器（ABAC-M1）。
 *
 * @author BlueWhale
 */
public final class AbacPolicyPersistenceAssembler {

    /**
     * 工具类禁止实例化
     */
    private AbacPolicyPersistenceAssembler() {
    }

    /**
     * 聚合根 → 持久化对象
     *
     * @param aggregate 策略聚合
     * @return 策略持久化对象
     */
    public static SysAbacPolicyPo toPo(AbacPolicyAggregate aggregate) {
        SysAbacPolicyPo po = new SysAbacPolicyPo();
        po.setId(aggregate.getId());
        po.setPolicyCode(aggregate.getPolicyCode());
        po.setPolicyName(aggregate.getPolicyName());
        po.setResourcePattern(aggregate.getResourcePattern());
        po.setAction(aggregate.getAction());
        po.setSubjectType(aggregate.getSubjectType());
        po.setSubjectValue(aggregate.getSubjectValue());
        po.setEffect(aggregate.getEffect());
        po.setConditionJson(aggregate.getConditionJson());
        po.setPriority(aggregate.getPriority());
        po.setStatus(aggregate.getStatus());
        po.setDescription(aggregate.getDescription());
        po.setCreateTime(aggregate.getCreateTime());
        po.setUpdateTime(aggregate.getUpdateTime());
        return po;
    }

    /**
     * 持久化对象 → 聚合根
     *
     * @param po 策略持久化对象
     * @return 策略聚合
     */
    public static AbacPolicyAggregate toDomain(SysAbacPolicyPo po) {
        return AbacPolicyAggregate.reconstitute(po.getId(), po.getPolicyCode(), po.getPolicyName(),
                po.getResourcePattern(), po.getAction(), po.getSubjectType(), po.getSubjectValue(),
                po.getEffect(), po.getConditionJson(), po.getPriority(), po.getStatus(), po.getDescription(),
                po.getCreateTime(), po.getUpdateTime());
    }
}
