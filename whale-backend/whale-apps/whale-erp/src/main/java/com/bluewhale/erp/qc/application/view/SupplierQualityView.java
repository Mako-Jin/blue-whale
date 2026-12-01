package com.bluewhale.erp.qc.application.view;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 供应商质量绩效视图（只读汇总）。
 *
 * <p>仅统计已判定（合格/不合格）且登记供应商的检验单；合格率按检验单数计算。</p>
 *
 * @author BlueWhale
 */
@Data
public class SupplierQualityView {

    /** 供应商编码 */
    private String supplierCode;

    /** 检验单总数 */
    private long totalInspections;

    /** 合格检验单数 */
    private long passedInspections;

    /** 不合格检验单数 */
    private long failedInspections;

    /** 合格率（百分比，保留两位小数） */
    private BigDecimal passRate;

    /** 送检数量合计 */
    private BigDecimal totalQuantity;

    /** 不合格检验单送检数量合计 */
    private BigDecimal failedQuantity;

    /** 最近检验日期 */
    private LocalDate lastInspectDate;
}
