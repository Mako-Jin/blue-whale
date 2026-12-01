package com.bluewhale.erp.qc.application.view;

import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

/**
 * 质量追溯与召回视图：按批次号聚合检验单与不合格品单。
 *
 * @author BlueWhale
 */
@Data
public class TraceabilityView {

    /** 批次号 */
    private String lotNo;

    /** 检验单数量 */
    private int inspectionCount;

    /** 不合格检验单数量（判定为不合格） */
    private int failedInspectionCount;

    /** 不合格品单数量 */
    private int ncrCount;

    /** 待处置不合格品单数量 */
    private int openNcrCount;

    /** 不合格数量合计 */
    private BigDecimal ncrQuantity;

    /** 是否需要召回（存在不合格检验或待处置不合格品） */
    private boolean recallRequired;

    /** 检验单明细 */
    private List<InspectionView> inspections;

    /** 不合格品单明细 */
    private List<NcrView> ncrs;
}
