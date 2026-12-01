package com.bluewhale.erp.qc.application.view;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 设备 OEE 月度趋势视图（按月汇总平均分项率与产量）。
 *
 * @author BlueWhale
 */
@Data
public class OeeTrendView {

    /** 统计期间 yyyyMM */
    private String period;

    /** 记录天数 */
    private Integer recordCount;

    /** 平均时间开动率 */
    private BigDecimal availabilityRate;

    /** 平均性能开动率 */
    private BigDecimal performanceRate;

    /** 平均合格率 */
    private BigDecimal qualityRate;

    /** 平均 OEE */
    private BigDecimal oeeRate;

    /** 实际产量合计 */
    private BigDecimal outputQty;

    /** 合格产量合计 */
    private BigDecimal goodQty;
}
