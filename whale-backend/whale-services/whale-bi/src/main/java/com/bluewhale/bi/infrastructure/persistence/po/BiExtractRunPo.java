package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDateTime;

/**
 * BI 抽取运行明细实体，对应表 {@code bi_extract_run}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_extract_run")
public class BiExtractRunPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 抽取任务ID */
    private Long taskId;

    /** 数据集ID */
    private Long datasetId;

    /** 触发方式：MANUAL / CRON */
    private String triggerType;

    /** 抽取模式 */
    private String extractMode;

    /** 运行结果 */
    private String status;

    /** 读取行数 */
    private Long readRows;

    /** 写入行数 */
    private Long writtenRows;

    /** 运行前水位 */
    private String watermarkBefore;

    /** 运行后水位 */
    private String watermarkAfter;

    /** 耗时（毫秒） */
    private Long costMs;

    /** 失败原因 */
    private String errorMessage;

    /** 开始时间 */
    private LocalDateTime startedAt;

    /** 结束时间 */
    private LocalDateTime finishedAt;
}
