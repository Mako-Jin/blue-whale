package com.bluewhale.erp.qc.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 设备备件实体，对应表 {@code erp_qc_spare_part}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_qc_spare_part")
public class SparePartEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 备件编号 */
    private String spareNo;

    /** 备件名称 */
    private String name;

    /** 规格型号 */
    private String spec;

    /** 计量单位 */
    private String unit;

    /** 适用设备编码 */
    private String equipmentNo;

    /** 当前库存数量 */
    private BigDecimal stockQty;

    /** 最低库存量 */
    private BigDecimal minQty;

    /** 存放位置 */
    private String location;

    /** 备注 */
    private String remark;
}
