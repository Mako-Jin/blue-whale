package com.bluewhale.erp.analytics.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * 预警计划建议实体，对应表 {@code erp_bi_alert_plan}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_bi_alert_plan")
public class AlertPlanEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 计划建议编号 */
    private String planNo;

    /** 来源预警事件ID */
    private Long eventId;

    /** 来源预警事件编号快照 */
    private String eventNo;

    /** 规则类型快照 */
    private String ruleType;

    /** 计划类型 */
    private String planType;

    /** 预警对象键快照 */
    private String objectKey;

    /** 计划建议内容 */
    private String content;

    /** 状态 */
    private String status;

    /** 创建人 */
    private String createdBy;

    /** 确认人 */
    private String confirmedBy;

    /** 确认时间 */
    private LocalDateTime confirmedAt;

    /** 取消人 */
    private String cancelledBy;

    /** 取消时间 */
    private LocalDateTime cancelledAt;

    /** 备注 */
    private String remark;
}
