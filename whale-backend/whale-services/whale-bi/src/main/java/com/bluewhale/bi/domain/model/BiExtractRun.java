package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 抽取运行明细（每次触发一条，成功与失败都落库）。
 *
 * @author BlueWhale
 */
@Data
public class BiExtractRun {

    /** 主键 */
    private Long id;

    /** 抽取任务 ID */
    private Long taskId;

    /** 数据集 ID */
    private Long datasetId;

    /** 触发方式：MANUAL / CRON */
    private String triggerType;

    /** 本次抽取模式：FULL / INCREMENT */
    private String extractMode;

    /** 运行结果：SUCCESS / FAILED */
    private String status;

    /** 从源库读取行数 */
    private long readRows;

    /** 写入宽表行数 */
    private long writtenRows;

    /** 本次运行前水位 */
    private String watermarkBefore;

    /** 本次运行后水位 */
    private String watermarkAfter;

    /** 耗时（毫秒） */
    private long costMs;

    /** 失败原因 */
    private String errorMessage;

    /** 开始时间 */
    private LocalDateTime startedAt;

    /** 结束时间 */
    private LocalDateTime finishedAt;

    /** 创建时间 */
    private LocalDateTime createTime;
}
