package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * BI 定时订阅实体，对应表 {@code bi_subscription}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_subscription")
public class BiSubscriptionPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 订阅名称 */
    private String subName;

    /** 目标类型：CHART / DASHBOARD */
    private String targetType;

    /** 图表ID（切换目标时必须能置空） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Long chartId;

    /** 大屏ID（切换目标时必须能置空） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Long dashboardId;

    /** 推送表达式 */
    private String cron;

    /** 渠道（逗号分隔） */
    private String channels;

    /** 接收人 JSON 数组 */
    private String recipientsJson;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 最近一次推送结果 */
    private String lastStatus;

    /** 最近一次失败原因（成功时必须能清空） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String lastError;

    /** 最近一次推送完成时间 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private LocalDateTime lastSendAt;

    /** 最近一次调度认领时间 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private LocalDateTime lastScheduleAt;

    /** 说明 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String description;
}
