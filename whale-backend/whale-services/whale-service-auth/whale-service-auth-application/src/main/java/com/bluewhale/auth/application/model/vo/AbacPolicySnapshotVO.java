package com.bluewhale.auth.application.model.vo;

/**
 * 数据策略快照视图对象（ABAC-M1，内网下发给业务服务做对象级判权）
 *
 * @param policyCode 策略编码
 * @param resourcePattern 数据资源模式
 * @param action 动作
 * @param subjectType 主体类型
 * @param subjectValue 主体值
 * @param effect 效果（ALLOW / DENY）
 * @param conditionJson 附加条件 JSON（可空）
 * @param priority 优先级
 * @author BlueWhale
 */
public record AbacPolicySnapshotVO(String policyCode, String resourcePattern, String action,
                                   String subjectType, String subjectValue, String effect,
                                   String conditionJson, int priority) {
}
