package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 抽取任务视图（前端契约字段）。
 *
 * @author BlueWhale
 */
@Data
public class ExtractTaskView {

    /** 主键 */
    private Long id;

    /** 数据集主键 */
    private Long datasetId;

    /** 数据集编码（展示用） */
    private String datasetCode;

    /** 数据集名称（展示用） */
    private String datasetName;

    /** 抽取模式：FULL / INCREMENT */
    private String extractMode;

    /** 水位字段 */
    private String watermarkField;

    /** 最近一次成功水位 */
    private String lastWatermark;

    /** 宽表名 */
    private String extractTable;

    /** 单批行数上限 */
    private int batchSize;

    /** 调度表达式 */
    private String cron;

    /** 状态：1 运行 / 0 停止 */
    private int status;

    /** 最近一次运行结果：NEVER / SUCCESS / FAILED */
    private String lastStatus;

    /** 最近一次写入行数 */
    private long lastRows;

    /** 最近一次耗时（毫秒） */
    private long lastCostMs;

    /** 最近一次失败原因 */
    private String lastError;

    /** 最近一次运行时间 */
    private LocalDateTime lastRunAt;

    /** 说明 */
    private String description;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
