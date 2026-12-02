package com.bluewhale.erp.analytics.domain.model;

import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 报表异步导出任务。
 *
 * <p>文件本体存 whale-file，本模型只持有 {@code fileId} / 文件名 / 大小引用；
 * 任务编号由应用服务按「前缀 + 当日流水」生成，租户内唯一。</p>
 *
 * @author BlueWhale
 */
@Data
public class ReportExportTask {

    /** 主键 */
    private Long id;

    /** 任务编号（租户内唯一） */
    private String taskNo;

    /** 报表编号 */
    private String reportNo;

    /** 导出格式 */
    private ReportExportFormat format;

    /** 统计开始日期 */
    private LocalDate fromDate;

    /** 统计结束日期 */
    private LocalDate toDate;

    /** 状态 */
    private ReportExportStatus status;

    /** 导出数据行数 */
    private Integer rowCount;

    /** whale-file 文件ID */
    private Long fileId;

    /** 导出文件名（含扩展名） */
    private String fileName;

    /** 导出文件大小（字节） */
    private Long fileSize;

    /** 失败原因 */
    private String errorMessage;

    /** 发起人用户ID */
    private Long requestedBy;

    /** 开始执行时间 */
    private LocalDateTime startedAt;

    /** 结束时间 */
    private LocalDateTime finishedAt;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;

    /**
     * 标记开始执行。
     */
    public void markRunning() {
        this.status = ReportExportStatus.RUNNING;
        this.startedAt = LocalDateTime.now();
        this.errorMessage = null;
    }

    /**
     * 标记导出成功。
     *
     * @param fileId   whale-file 文件ID
     * @param fileName 导出文件名
     * @param fileSize 文件大小（字节）
     * @param rowCount 数据行数
     */
    public void markSuccess(Long fileId, String fileName, Long fileSize, int rowCount) {
        this.status = ReportExportStatus.SUCCESS;
        this.fileId = fileId;
        this.fileName = fileName;
        this.fileSize = fileSize;
        this.rowCount = rowCount;
        this.errorMessage = null;
        this.finishedAt = LocalDateTime.now();
    }

    /**
     * 标记导出失败。
     *
     * @param message 失败原因
     */
    public void markFailed(String message) {
        this.status = ReportExportStatus.FAILED;
        this.errorMessage = truncate(message);
        this.finishedAt = LocalDateTime.now();
    }

    /**
     * 失败原因截断到表字段上限（512）。
     *
     * @param message 原始信息
     * @return 截断后的信息
     */
    private String truncate(String message) {
        if (message == null || message.isBlank()) {
            return "导出执行失败";
        }
        return message.length() > 500 ? message.substring(0, 500) : message;
    }
}
