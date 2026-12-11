package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * BI 抽取对账记录：同一租户下「源库口径」与「宽表口径」的行数与度量合计比对。
 *
 * @author BlueWhale
 */
@Data
public class BiExtractCheck {

    /** 主键 */
    private Long id;

    /** 抽取任务 ID */
    private Long taskId;

    /** 数据集 ID */
    private Long datasetId;

    /** 对账类型：COUNT_SUM */
    private String checkType;

    /** 对账水位上界（为空表示全量口径） */
    private String watermarkUpper;

    /** 源库行数 */
    private long sourceRows;

    /** 宽表行数 */
    private long targetRows;

    /** 源库度量合计（无数值度量字段时为空） */
    private BigDecimal sourceSum;

    /** 宽表度量合计（无数值度量字段时为空） */
    private BigDecimal targetSum;

    /** 是否一致 */
    private boolean matched;

    /** 偏差说明 */
    private String message;

    /** 对账时间 */
    private LocalDateTime checkedAt;

    /** 创建时间 */
    private LocalDateTime createTime;
}
