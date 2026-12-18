package com.bluewhale.auth.application.model.vo;

import com.bluewhale.auth.domain.aggregate.AbacPolicyAggregate;

import java.time.LocalDateTime;

/**
 * 数据策略视图对象（ABAC-M1）
 *
 * @param id 主键
 * @param policyCode 策略编码
 * @param policyName 策略名称
 * @param resourcePattern 数据资源模式
 * @param action 动作
 * @param subjectType 主体类型
 * @param subjectValue 主体值
 * @param effect 效果（ALLOW / DENY）
 * @param conditionJson 附加条件 JSON（可空）
 * @param priority 优先级
 * @param status 状态（1 启用 / 0 停用）
 * @param description 描述
 * @param createTime 创建时间
 * @param updateTime 更新时间
 * @author BlueWhale
 */
public record AbacPolicyVO(Long id, String policyCode, String policyName, String resourcePattern,
                           String action, String subjectType, String subjectValue, String effect,
                           String conditionJson, int priority, int status, String description,
                           LocalDateTime createTime, LocalDateTime updateTime) {

    /**
     * 由聚合装配视图对象
     *
     * @param policy 策略聚合
     * @return 视图对象
     */
    public static AbacPolicyVO from(AbacPolicyAggregate policy) {
        return new AbacPolicyVO(policy.getId(), policy.getPolicyCode(), policy.getPolicyName(),
                policy.getResourcePattern(), policy.getAction(), policy.getSubjectType(),
                policy.getSubjectValue(), policy.getEffect(), policy.getConditionJson(), policy.getPriority(),
                policy.getStatus(), policy.getDescription(), policy.getCreateTime(), policy.getUpdateTime());
    }
}
