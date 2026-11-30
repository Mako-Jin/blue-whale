package com.bluewhale.erp.finance.application.view;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 折旧计提执行结果。
 *
 * @author BlueWhale
 */
@Data
public class DepreciationRunView {

    /** 计提期间 */
    private String periodCode;

    /** 计提资产数 */
    private int assetCount;

    /** 本期折旧合计 */
    private BigDecimal totalAmount;

    /** 折旧凭证 ID（无计提时为空） */
    private Long voucherId;
}
