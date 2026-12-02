package com.bluewhale.erp.analytics.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 报表计划通知任务视图。
 *
 * @author BlueWhale
 */
@Data
public class ReportNotifyTaskView {

    /** 主键 */
    private Long id;

    /** 报表计划编号 */
    private String scheduleNo;

    /** 报表计划名称 */
    private String scheduleName;

    /** 报表编号 */
    private String reportNo;

    /** 报表名称 */
    private String reportName;

    /** 计划渠道 */
    private String channel;

    /** 接收人 */
    private String recipients;

    /** 计划执行时间 */
    private LocalDateTime runTime;

    /** 状态：PENDING / SUCCESS / FAILED */
    private String status;

    /** 已失败重试次数 */
    private Integer attemptCount;

    /** 下次尝试时间 */
    private LocalDateTime nextRetryTime;

    /** 最近一次失败原因 */
    private String lastError;

    /** 创建时间 */
    private LocalDateTime createTime;
}
