package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.erp.common.Amounts;
import com.bluewhale.erp.common.ErpErrorCode;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 成本分摊计算器：按产品完工数量占比分摊材料、人工与制造费用。
 *
 * <p>前三行按占比四舍五入到分，最后一行吸收尾差，保证各类成本分摊合计与归集合计一致。</p>
 *
 * @author BlueWhale
 */
public final class CostAllocationCalculator {

    /** 权重占比小数位 */
    private static final int RATIO_SCALE = 6;

    /** 单位成本小数位 */
    private static final int UNIT_COST_SCALE = 4;

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private CostAllocationCalculator() {
    }

    /**
     * 执行成本分摊。
     *
     * @param periodCode  期间 yyyyMM
     * @param collections 该期间成本归集记录
     * @param lines       产品完工数量与标准单位成本
     * @return 分摊结果
     */
    public static List<CostAllocationResult> calculate(String periodCode,
                                                       List<CostCollection> collections,
                                                       List<CostAllocationLine> lines) {
        String period = CostCollection.normalizePeriod(periodCode);
        if (lines == null || lines.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID, "至少需要一行产品分摊数据");
        }
        BigDecimal totalMaterial = sum(collections, FinanceStatus.COST_MATERIAL);
        BigDecimal totalLabor = sum(collections, FinanceStatus.COST_LABOR);
        BigDecimal totalOverhead = sum(collections, FinanceStatus.COST_OVERHEAD);
        BigDecimal totalQuantity = validateAndSum(lines);

        List<CostAllocationResult> results = new ArrayList<>();
        BigDecimal allocatedMaterial = zero();
        BigDecimal allocatedLabor = zero();
        BigDecimal allocatedOverhead = zero();
        for (int index = 0; index < lines.size(); index++) {
            CostAllocationLine line = lines.get(index);
            boolean last = index == lines.size() - 1;
            BigDecimal material = last
                    ? totalMaterial.subtract(allocatedMaterial)
                    : allocate(totalMaterial, line.getQuantity(), totalQuantity);
            BigDecimal labor = last
                    ? totalLabor.subtract(allocatedLabor)
                    : allocate(totalLabor, line.getQuantity(), totalQuantity);
            BigDecimal overhead = last
                    ? totalOverhead.subtract(allocatedOverhead)
                    : allocate(totalOverhead, line.getQuantity(), totalQuantity);
            allocatedMaterial = allocatedMaterial.add(material);
            allocatedLabor = allocatedLabor.add(labor);
            allocatedOverhead = allocatedOverhead.add(overhead);

            BigDecimal totalCost = material.add(labor).add(overhead)
                    .setScale(Amounts.SCALE, RoundingMode.HALF_UP);
            BigDecimal unitCost = totalCost.divide(line.getQuantity(), UNIT_COST_SCALE, RoundingMode.HALF_UP);
            BigDecimal variance = totalCost
                    .subtract(line.getStandardUnitCost().multiply(line.getQuantity()))
                    .setScale(Amounts.SCALE, RoundingMode.HALF_UP);

            CostAllocationResult result = new CostAllocationResult();
            result.setPeriodCode(period);
            result.setProductItemId(line.getProductItemId());
            result.setProductCode(line.getProductCode().trim());
            result.setProductName(line.getProductName());
            result.setQuantity(line.getQuantity());
            result.setWeightRatio(line.getQuantity().divide(totalQuantity, RATIO_SCALE, RoundingMode.HALF_UP));
            result.setMaterialCost(material);
            result.setLaborCost(labor);
            result.setOverheadCost(overhead);
            result.setTotalCost(totalCost);
            result.setUnitCost(unitCost);
            result.setStandardUnitCost(line.getStandardUnitCost());
            result.setVariance(variance);
            results.add(result);
        }
        return results;
    }

    /**
     * 校验分摊行并汇总完工数量。
     *
     * @param lines 分摊输入行
     * @return 完工数量合计
     */
    private static BigDecimal validateAndSum(List<CostAllocationLine> lines) {
        Set<String> codes = new HashSet<>();
        BigDecimal totalQuantity = BigDecimal.ZERO;
        for (CostAllocationLine line : lines) {
            if (line.getProductCode() == null || line.getProductCode().isBlank()) {
                throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID, "产品编码不能为空");
            }
            if (!codes.add(line.getProductCode().trim())) {
                throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID,
                        "产品编码重复：" + line.getProductCode().trim());
            }
            if (line.getQuantity() == null || line.getQuantity().signum() <= 0) {
                throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID, "完工数量须大于 0");
            }
            if (line.getStandardUnitCost() == null || line.getStandardUnitCost().signum() < 0) {
                throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID, "标准单位成本不能为负数");
            }
            totalQuantity = totalQuantity.add(line.getQuantity());
        }
        if (totalQuantity.signum() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.COST_INVALID, "完工数量合计须大于 0");
        }
        return totalQuantity;
    }

    /**
     * 按占比分摊单项成本。
     *
     * @param total     成本合计
     * @param quantity  本行数量
     * @param totalQty  数量合计
     * @return 分摊金额
     */
    private static BigDecimal allocate(BigDecimal total, BigDecimal quantity, BigDecimal totalQty) {
        return total.multiply(quantity).divide(totalQty, Amounts.SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 汇总指定类型的归集金额。
     *
     * @param collections 归集记录
     * @param costType    成本类型
     * @return 合计
     */
    private static BigDecimal sum(List<CostCollection> collections, String costType) {
        if (collections == null) {
            return zero();
        }
        return collections.stream()
                .filter(collection -> costType.equals(collection.getCostType()))
                .map(collection -> collection.getAmount() == null ? BigDecimal.ZERO : collection.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(Amounts.SCALE, RoundingMode.HALF_UP);
    }

    /**
     * 零值（两位小数）。
     *
     * @return 零
     */
    private static BigDecimal zero() {
        return BigDecimal.ZERO.setScale(Amounts.SCALE, RoundingMode.HALF_UP);
    }
}
