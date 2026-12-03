package com.bluewhale.erp.analytics.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 报表计划通知任务（重试队列）。
 *
 * <p>一条计划执行事件对应一条任务，保存投递所需的渠道、接收人与模板变量快照，
 * 避免重试时计划已被修改导致内容漂移。</p>
 *
 * @author BlueWhale
 */
@Data
public class ReportNotifyTask {

    /** 主键 */
    private Long id;

    /** 租户 ID（后台重试线程用于还原租户上下文） */
    private Long tenantId;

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

    /** 接收人（分隔符原样保存） */
    private String recipients;

    /** 计划执行时间 */
    private LocalDateTime runTime;

    /** 状态 */
    private ReportNotifyStatus status;

    /** 已失败重试次数 */
    private Integer attemptCount;

    /** 下次尝试时间 */
    private LocalDateTime nextRetryTime;

    /** 最近一次失败原因 */
    private String lastError;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;

    /**
     * 标记投递成功。
     */
    public void markSuccess() {
        this.status = ReportNotifyStatus.SUCCESS;
        this.nextRetryTime = null;
        this.lastError = null;
    }

    /**
     * 记录一次失败尝试；未达上限则按传入时间等待下次重试，达到上限置为 FAILED。
     *
     * @param error       失败原因
     * @param nextRetryAt 下次重试时间（达到上限时忽略）
     * @param exhausted   是否重试次数已耗尽
     */
    public void markAttemptFailed(String error, LocalDateTime nextRetryAt, boolean exhausted) {
        this.attemptCount = (attemptCount == null ? 0 : attemptCount) + 1;
        this.lastError = truncate(error);
        if (exhausted) {
            this.status = ReportNotifyStatus.FAILED;
            this.nextRetryTime = null;
        } else {
            this.status = ReportNotifyStatus.PENDING;
            this.nextRetryTime = nextRetryAt;
        }
    }

    /**
     * 失败原因截断到表字段上限（512）。
     *
     * @param message 原始信息
     * @return 截断后的信息
     */
    private String truncate(String message) {
        if (message == null || message.isBlank()) {
            return "通知投递失败";
        }
        return message.length() > 500 ? message.substring(0, 500) : message;
    }
}
