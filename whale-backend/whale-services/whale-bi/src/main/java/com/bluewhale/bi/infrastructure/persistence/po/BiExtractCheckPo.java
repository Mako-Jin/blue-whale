package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * BI 抽取对账记录实体，对应表 {@code bi_extract_check}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_extract_check")
public class BiExtractCheckPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 抽取任务ID */
    private Long taskId;

    /** 数据集ID */
    private Long datasetId;

    /** 对账类型 */
    private String checkType;

    /** 对账水位上界 */
    private String watermarkUpper;

    /** 源库行数 */
    private Long sourceRows;

    /** 宽表行数 */
    private Long targetRows;

    /** 源库合计 */
    private BigDecimal sourceSum;

    /** 宽表合计 */
    private BigDecimal targetSum;

    /** 是否一致：1是/0否 */
    private Integer matched;

    /** 偏差说明 */
    private String message;

    /** 对账时间 */
    private LocalDateTime checkedAt;
}
