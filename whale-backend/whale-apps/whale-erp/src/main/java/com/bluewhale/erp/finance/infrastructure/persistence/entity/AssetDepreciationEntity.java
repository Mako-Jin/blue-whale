package com.bluewhale.erp.finance.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 固定资产折旧计提记录实体，对应表 {@code erp_fin_asset_depreciation}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_fin_asset_depreciation")
public class AssetDepreciationEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 资产主键 */
    private Long assetId;

    /** 资产编号快照 */
    private String assetNo;

    /** 计提期间 */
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
