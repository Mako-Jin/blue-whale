package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * BI 导出任务实体，对应表 {@code bi_export}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_export")
public class BiExportTaskPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 目标类型：CHART / DATASET */
    private String targetType;

    /** 图表ID */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Long chartId;

    /** 数据集ID */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Long datasetId;

    /** 导出格式 */
    private String exportFormat;

    /** whale-file 文件ID */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Long fileId;

    /** 导出文件名 */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String fileName;

    /** 导出行数 */
    private Long rowCount;

    /** 状态 */
    private String status;

    /** 失败原因（成功时必须能清空） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String errorMessage;

    /** 生成耗时（毫秒） */
    private Long costMs;

    /** 开始时间 */
    private LocalDateTime startedAt;

    /** 结束时间 */
    private LocalDateTime finishedAt;
}
