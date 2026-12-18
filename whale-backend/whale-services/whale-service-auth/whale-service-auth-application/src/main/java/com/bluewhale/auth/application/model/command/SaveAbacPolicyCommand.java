package com.bluewhale.auth.application.model.command;

/**
 * 保存数据策略命令（ABAC-M1）
 *
 * @param policyCode 策略编码（新建必填、全局唯一、更新不可变）
 * @param policyName 策略名称
 * @param resourcePattern 数据资源模式（data:crm:customer / data:crm:*）
 * @param action 动作（READ / UPDATE / EXPORT / DELETE / *）
 * @param subjectType 主体类型（USER / ROLE / DEPT / ALL）
 * @param subjectValue 主体值（用户 ID / 角色编码 / 部门 ID / *）
 * @param effect 效果（ALLOW / DENY）
 * @param conditionJson 附加条件 JSON（可空）
 * @param priority 优先级（可空默认 100）
 * @param status 状态（可空，新建默认启用）
 * @param description 描述（可空）
 * @author BlueWhale
 */
public record SaveAbacPolicyCommand(String policyCode, String policyName, String resourcePattern,
                                    String action, String subjectType, String subjectValue,
                                    String effect, String conditionJson, Integer priority,
                                    Integer status, String description) {
}
