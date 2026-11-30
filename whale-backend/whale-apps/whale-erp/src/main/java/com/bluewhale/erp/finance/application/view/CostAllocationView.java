package com.bluewhale.erp.finance.application.view;

import com.bluewhale.erp.finance.domain.model.CostAllocationResult;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 成本分摊结果视图。
 *
 * @author BlueWhale
 */
@Data
public class CostAllocationView {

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

    /**
     * 由领域对象构建视图。
     *
     * @param result 分摊结果
     * @return 视图
     */
    public static CostAllocationView of(CostAllocationResult result) {
        CostAllocationView view = new CostAllocationView();
        view.setId(result.getId());
        view.setPeriodCode(result.getPeriodCode());
        view.setProductItemId(result.getProductItemId());
        view.setProductCode(result.getProductCode());
        view.setProductName(result.getProductName());
        view.setQuantity(result.getQuantity());
        view.setWeightRatio(result.getWeightRatio());
        view.setMaterialCost(result.getMaterialCost());
        view.setLaborCost(result.getLaborCost());
        view.setOverheadCost(result.getOverheadCost());
        view.setTotalCost(result.getTotalCost());
        view.setUnitCost(result.getUnitCost());
        view.setStandardUnitCost(result.getStandardUnitCost());
        view.setVariance(result.getVariance());
        return view;
    }
}
