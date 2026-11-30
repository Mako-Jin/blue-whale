package com.bluewhale.erp.mfg.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 生产联产品 / 副产品实体，对应表 {@code erp_mfg_production_coproduct}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_mfg_production_coproduct")
public class ProductionCoproductEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 生产订单 ID */
    private Long orderId;

    /** 行号 */
    private Integer lineNo;

    /** 物料 ID */
    private Long itemId;

    /** 物料编码 */
    private String itemCode;

    /** 物料名称 */
    private String itemName;

    /** 计量单位 */
    private String uom;

    /** 产出类型：COPRODUCT / BYPRODUCT */
    private String outputType;

    /** 整单计划产出数量 */
    private BigDecimal plannedQuantity;

    /** 材料成本分摊比例 */
    private BigDecimal costShare;

    /** 累计已入库数量 */
    private BigDecimal receivedQuantity;

    /** 累计已入库成本 */
    private BigDecimal receivedCost;
}
