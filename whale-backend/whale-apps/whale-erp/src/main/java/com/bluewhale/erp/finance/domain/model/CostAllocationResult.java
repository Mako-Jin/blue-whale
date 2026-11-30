package com.bluewhale.erp.finance.domain.model;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 成本分摊结果行。
 *
 * <p>三类成本按完工数量占比分摊，尾差由最后一行吸收，保证分摊合计等于归集合计；
 * 差异 = 分摊总成本 − 标准单位成本 × 完工数量。</p>
 *
 * @author BlueWhale
 */
@Data
public class CostAllocationResult {

    /** 主键 */
    private Long id;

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
