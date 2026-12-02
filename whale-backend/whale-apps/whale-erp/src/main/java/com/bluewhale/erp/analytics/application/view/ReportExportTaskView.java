package com.bluewhale.erp.analytics.application.view;

import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 报表异步导出任务视图。
 *
 * @author BlueWhale
 */
@Data
public class ReportExportTaskView {

    /** 任务编号 */
    private String taskNo;

    /** 报表编号 */
    private String reportNo;

    /** 导出格式 */
    private String format;

    /** 统计开始日期 */
    private LocalDate fromDate;

    /** 统计结束日期 */
    private LocalDate toDate;

    /** 状态：PENDING / RUNNING / SUCCESS / FAILED */
    private String status;

    /** 导出数据行数 */
    private Integer rowCount;

    /** 导出文件名 */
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
}
