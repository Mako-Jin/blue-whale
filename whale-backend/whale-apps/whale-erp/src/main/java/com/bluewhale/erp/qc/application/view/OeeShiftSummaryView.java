package com.bluewhale.erp.qc.application.view;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 设备 OEE 班次汇总视图（按班次加权汇总分项率与产量）。
 *
 * @author BlueWhale
 */
@Data
public class OeeShiftSummaryView {

    /** 班次：DAY / NIGHT / UNSPECIFIED */
    private String shift;

    /** 记录天数 */
    private Integer recordCount;

    /** 计划运行分钟合计 */
    private BigDecimal plannedMinutes;

    /** 实际运行分钟合计 */
    private BigDecimal runMinutes;

    /** 停机分钟合计 */
    private BigDecimal downMinutes;

    /** 理论产量合计 */
    private BigDecimal idealQty;

    /** 实际产量合计 */
    private BigDecimal outputQty;

    /** 合格产量合计 */
    private BigDecimal goodQty;

    /** 时间开动率 */
    private BigDecimal availabilityRate;

    /** 性能开动率 */
    private BigDecimal performanceRate;

    /** 合格率 */
    private BigDecimal qualityRate;

    /** OEE */
    private BigDecimal oeeRate;
}
