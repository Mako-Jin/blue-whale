package com.bluewhale.erp.qc.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 设备档案实体，对应表 {@code erp_qc_equipment}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_qc_equipment")
public class EquipmentEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 设备编码 */
    private String equipmentNo;

    /** 设备名称 */
    private String name;

    /** 设备类型 */
    private String equipmentType;

    /** 安装位置 */
    private String location;

    /** 状态 */
    private String status;

    /** 购置日期 */
    private LocalDate purchaseDate;

    /** 资产编号 */
    private String assetNo;

    /** 资产原值 */
    private BigDecimal originalCost;

    /** 残值率（0–1） */
    private BigDecimal salvageRate;

    /** 预计使用月数 */
    private Integer usefulLifeMonths;

    /** 累计折旧 */
    private BigDecimal accumulatedDepreciation;

    /** 账面净值 */
    private BigDecimal netBookValue;

    /** 最后折旧期间 yyyyMM */
    private String lastDepreciationPeriod;

    /** 备注 */
    private String remark;
}
