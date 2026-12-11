package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 导出任务视图（与前端契约字段一致）。
 *
 * @author BlueWhale
 */
@Data
public class ExportTaskView {

    /** 主键 */
    private Long id;

    /** 目标类型：CHART / DATASET */
    private String targetType;

    /** 图表ID */
    private Long chartId;

    /** 数据集ID */
    private Long datasetId;

    /** 导出格式 */
    private String format;

    /** whale-file 文件ID（成功后回填） */
    private Long fileId;

    /** 导出文件名 */
    private String fileName;

    /** 导出行数 */
    private long rowCount;

    /** 状态：PENDING / RUNNING / SUCCESS / FAILED */
    private String status;

    /** 失败原因 */
    private String errorMessage;

    /** 生成耗时（毫秒） */
    private long costMs;

    /** 开始时间 */
    private LocalDateTime startedAt;

    /** 结束时间 */
    private LocalDateTime finishedAt;

    /** 创建时间 */
    private LocalDateTime createTime;
}
