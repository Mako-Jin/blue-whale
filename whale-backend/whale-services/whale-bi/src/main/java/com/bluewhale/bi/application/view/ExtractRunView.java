package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 抽取运行明细视图。
 *
 * @author BlueWhale
 */
@Data
public class ExtractRunView {

    /** 主键 */
    private Long id;

    /** 抽取任务主键 */
    private Long taskId;

    /** 数据集主键 */
    private Long datasetId;

    /** 触发方式：MANUAL / CRON */
    private String triggerType;

    /** 抽取模式 */
    private String extractMode;

    /** 运行结果：SUCCESS / FAILED */
    private String status;

    /** 读取行数 */
    private long readRows;

    /** 写入行数 */
    private long writtenRows;

    /** 运行前水位 */
    private String watermarkBefore;

    /** 运行后水位 */
    private String watermarkAfter;

    /** 耗时（毫秒） */
    private long costMs;

    /** 失败原因 */
    private String errorMessage;

    /** 开始时间 */
    private LocalDateTime startedAt;

    /** 结束时间 */
    private LocalDateTime finishedAt;
}
