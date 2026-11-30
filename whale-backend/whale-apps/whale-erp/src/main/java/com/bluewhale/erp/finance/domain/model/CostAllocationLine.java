package com.bluewhale.erp.finance.domain.model;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 成本分摊输入行：产品完工数量与标准单位成本。
 *
 * @author BlueWhale
 */
@Data
public class CostAllocationLine {

    /** 产品物料ID（可空，手工录入时为空） */
    private Long productItemId;

    /** 产品编码 */
    private String productCode;

    /** 产品名称 */
    private String productName;

    /** 完工数量（分摊权重） */
    private BigDecimal quantity;

    /** 标准单位成本 */
    private BigDecimal standardUnitCost;

    /**
     * 构造分摊输入行。
     *
     * @param productItemId    产品物料ID
     * @param productCode      产品编码
     * @param productName      产品名称
     * @param quantity         完工数量
     * @param standardUnitCost 标准单位成本
     * @return 输入行
     */
    public static CostAllocationLine of(Long productItemId, String productCode, String productName,
                                        BigDecimal quantity, BigDecimal standardUnitCost) {
        CostAllocationLine line = new CostAllocationLine();
        line.setProductItemId(productItemId);
        line.setProductCode(productCode);
        line.setProductName(productName);
        line.setQuantity(quantity);
        line.setStandardUnitCost(standardUnitCost);
        return line;
    }
}
