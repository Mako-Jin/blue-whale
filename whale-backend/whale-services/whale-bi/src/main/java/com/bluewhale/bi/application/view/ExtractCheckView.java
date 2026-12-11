package com.bluewhale.bi.application.view;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 抽取对账视图。
 *
 * @author BlueWhale
 */
@Data
public class ExtractCheckView {

    /** 主键 */
    private Long id;

    /** 抽取任务主键 */
    private Long taskId;

    /** 数据集主键 */
    private Long datasetId;

    /** 对账类型 */
    private String checkType;

    /** 对账水位上界（为空表示全量口径） */
    private String watermarkUpper;

    /** 源库行数 */
    private long sourceRows;

    /** 宽表行数 */
    private long targetRows;

    /** 源库合计 */
    private BigDecimal sourceSum;

    /** 宽表合计 */
    private BigDecimal targetSum;

    /** 是否一致 */
    private boolean matched;

    /** 偏差说明 */
    private String message;

    /** 对账时间 */
    private LocalDateTime checkedAt;
}
