package com.bluewhale.erp.analytics.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * 报表计划通知任务实体，对应表 {@code erp_bi_report_notify_task}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_bi_report_notify_task")
public class ReportNotifyTaskEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户 ID */
    private Long tenantId;

    /** 报表计划编号 */
    private String scheduleNo;

    /** 报表计划名称 */
    private String scheduleName;

    /** 报表计划名称检索串（全拼+首字母） */
    private String scheduleNamePinyin;

    /** 报表编号 */
    private String reportNo;

    /** 报表名称 */
    private String reportName;

    /** 报表名称检索串（全拼+首字母） */
    private String reportNamePinyin;

    /** 计划渠道 */
    private String channel;

    /** 接收人 */
    private String recipients;

    /** 接收人检索串（全拼+首字母） */
    private String recipientsPinyin;

    /** 计划执行时间 */
    private LocalDateTime runTime;

    /** 状态 */
    private String status;

    /** 已失败重试次数 */
    private Integer attemptCount;

    /** 下次尝试时间 */
    private LocalDateTime nextRetryTime;

    /** 最近一次失败原因 */
    private String lastError;
}
