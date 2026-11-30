package com.bluewhale.erp.finance.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 成本分摊结果实体，对应表 {@code erp_fin_cost_allocation}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_fin_cost_allocation")
public class CostAllocationEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 产品物料ID */
    private Long productItemId;

    /** 产品编码 */
    private String productCode;

    /** 产品名称 */
    private String productName;

    /** 完工数量 */
    private BigDecimal quantity;

    /** 分摊权重占比 */
    private BigDecimal weightRatio;

    /** 分摊材料成本 */
    private BigDecimal materialCost;

    /** 分摊人工成本 */
    private BigDecimal laborCost;

    /** 分摊制造费用 */
    private BigDecimal overheadCost;

    /** 分摊总成本 */
    private BigDecimal totalCost;

    /** 实际单位成本 */
    private BigDecimal unitCost;

    /** 标准单位成本 */
    private BigDecimal standardUnitCost;

    /** 成本差异 */
    private BigDecimal variance;
}
