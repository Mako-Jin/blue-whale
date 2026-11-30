package com.bluewhale.erp.finance.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 固定资产卡片实体，对应表 {@code erp_fin_asset}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_fin_asset")
public class FixedAssetEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 资产编号 */
    private String assetNo;

    /** 资产名称 */
    private String name;

    /** 资产类别 */
    private String category;

    /** 使用部门 */
    private String department;

    /** 存放地点 */
    private String location;

    /** 购入日期 */
    private LocalDate acquisitionDate;

    /** 原值 */
    private BigDecimal originalCost;

    /** 残值率 */
    private BigDecimal salvageRate;

    /** 预计使用月数 */
    private Integer usefulLifeMonths;

    /** 累计折旧 */
    private BigDecimal accumulatedDepreciation;

    /** 账面净值 */
    private BigDecimal netBookValue;

    /** 状态 */
    private String status;

    /** 资金来源科目 */
    private String fundingAccount;

    /** 处置日期 */
    private LocalDate disposedDate;

    /** 处置收入 */
    private BigDecimal disposalAmount;

    /** 备注 */
    private String remark;
}
