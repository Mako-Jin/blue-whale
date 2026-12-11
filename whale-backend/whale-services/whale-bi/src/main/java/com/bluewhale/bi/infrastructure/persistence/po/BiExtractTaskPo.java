package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * BI 抽取任务实体，对应表 {@code bi_extract_task}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_extract_task")
public class BiExtractTaskPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 数据集ID */
    private Long datasetId;

    /** 抽取模式：FULL / INCREMENT */
    private String extractMode;

    /** 水位字段 */
    private String watermarkField;

    /** 最近一次成功写入的最大水位（为空时必须重置，避免旧水位污染新宽表） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String lastWatermark;

    /** 宽表名 */
    private String extractTable;

    /** 单批行数上限 */
    private Integer batchSize;

    /** 调度表达式 */
    private String cron;

    /** 状态：1 运行 / 0 停止 */
    private Integer status;

    /** 最近一次运行结果 */
    private String lastStatus;

    /** 最近一次写入行数 */
    private Long lastRows;

    /** 最近一次耗时（毫秒） */
    private Long lastCostMs;

    /** 最近一次失败原因（成功时必须能清空） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String lastError;

    /** 最近一次运行时间 */
    private LocalDateTime lastRunAt;

    /** 最近一次调度认领时间（cron 到期判定与多实例抢占） */
    private LocalDateTime lastScheduleAt;

    /** 说明 */
    private String description;
}
