package com.bluewhale.erp.analytics.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 预警计划建议视图。
 *
 * @author BlueWhale
 */
@Data
public class AlertPlanView {

    /** 主键 */
    private Long id;

    /** 计划建议编号 */
    private String planNo;

    /** 来源预警事件ID */
    private Long eventId;

    /** 来源预警事件编号 */
    private String eventNo;

    /** 规则类型 */
    private String ruleType;

    /** 计划类型 */
    private String planType;

    /** 预警对象键 */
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
