package com.bluewhale.erp.analytics.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 报表异步导出任务实体，对应表 {@code erp_bi_report_export_task}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_bi_report_export_task")
public class ReportExportTaskEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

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

    /** 状态 */
    private String status;

    /** 数据行数 */
    private Integer rowCount;

    /** whale-file 文件ID */
    private Long fileId;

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

    /** 备注 */
    private String remark;
}
