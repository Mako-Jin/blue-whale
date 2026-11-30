package com.bluewhale.erp.finance.domain.model;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 固定资产折旧计提记录。
 *
 * <p>按「资产 + 期间」唯一，既作为折旧明细，也作为重复计提的幂等保护。</p>
 *
 * @author BlueWhale
 */
@Data
public class AssetDepreciation {

    /** 主键 */
    private Long id;

    /** 资产主键 */
    private Long assetId;

    /** 资产编号快照 */
    private String assetNo;

    /** 计提期间 yyyyMM */
    private String periodCode;

    /** 本期折旧额 */
    private BigDecimal amount;

    /** 计提后累计折旧 */
    private BigDecimal accumulatedAfter;

    /** 折旧凭证 ID */
    private Long voucherId;

    /** 备注 */
    private String remark;
}
