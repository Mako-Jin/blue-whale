package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * BI 预聚合定义实体，对应表 {@code bi_pre_aggregate}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_pre_aggregate")
public class BiPreAggregatePo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 数据集ID */
    private Long datasetId;

    /** 预聚合编码 */
    private String aggCode;

    /** 预聚合名称 */
    private String aggName;

    /** 汇总表名（服务端生成） */
    private String aggTable;

    /** 维度字段 JSON 数组 */
    private String dimensionJson;

    /** 度量与聚合 JSON 数组 */
    private String measureJson;

    /** 刷新方式：MANUAL / CRON */
    private String refreshMode;

    /** 定时刷新表达式 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String cron;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 最近一次刷新结果 */
    private String lastStatus;

    /** 最近一次写入行数 */
    private Long lastRows;

    /** 最近一次刷新耗时（毫秒） */
    private Long lastCostMs;

    /** 最近一次失败原因（成功时必须能清空） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String lastError;

    /** 最近一次刷新完成时间 */
    private LocalDateTime lastRefreshAt;

    /** 最近一次调度认领时间 */
    private LocalDateTime lastScheduleAt;

    /** 说明 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String description;
}
