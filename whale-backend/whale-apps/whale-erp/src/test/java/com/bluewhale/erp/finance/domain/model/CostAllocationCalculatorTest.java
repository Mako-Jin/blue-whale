package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link CostAllocationCalculator} 单元测试。
 *
 * @author BlueWhale
 */
class CostAllocationCalculatorTest {

    @Test
    @DisplayName("按完工数量占比分摊三类成本，并与标准成本比较差异")
    void shouldAllocateByQuantity() {
        List<CostCollection> collections = List.of(
                CostCollection.create("202611", "C1", "MATERIAL", new BigDecimal("1000"), null),
                CostCollection.create("202611", "C2", "LABOR", new BigDecimal("400"), null),
                CostCollection.create("202611", "C3", "OVERHEAD", new BigDecimal("200"), null));
        List<CostAllocationLine> lines = List.of(
                CostAllocationLine.of(null, "P1", "产品一", new BigDecimal("60"), new BigDecimal("15")),
                CostAllocationLine.of(null, "P2", "产品二", new BigDecimal("40"), new BigDecimal("15")));

        List<CostAllocationResult> results =
                CostAllocationCalculator.calculate("202611", collections, lines);

        assertEquals(2, results.size());
        CostAllocationResult first = results.get(0);
        assertAmount("600", first.getMaterialCost());
        assertAmount("240", first.getLaborCost());
        assertAmount("120", first.getOverheadCost());
        assertAmount("960", first.getTotalCost());
        assertAmount("16", first.getUnitCost());
        assertAmount("60", first.getVariance());
        assertEquals(0, first.getWeightRatio().compareTo(new BigDecimal("0.6")));
        CostAllocationResult second = results.get(1);
        assertAmount("400", second.getMaterialCost());
        assertAmount("160", second.getLaborCost());
        assertAmount("80", second.getOverheadCost());
        assertAmount("640", second.getTotalCost());
        assertAmount("40", second.getVariance());
    }

    @Test
    @DisplayName("尾差由最后一行吸收，分摊合计等于归集合计")
    void shouldAbsorbRoundingDifference() {
        List<CostCollection> collections = List.of(
                CostCollection.create("202611", "C1", "MATERIAL", new BigDecimal("100"), null));
        List<CostAllocationLine> lines = List.of(
                CostAllocationLine.of(null, "P1", "产品一", BigDecimal.ONE, BigDecimal.ZERO),
                CostAllocationLine.of(null, "P2", "产品二", BigDecimal.ONE, BigDecimal.ZERO),
                CostAllocationLine.of(null, "P3", "产品三", BigDecimal.ONE, BigDecimal.ZERO));

        List<CostAllocationResult> results =
                CostAllocationCalculator.calculate("202611", collections, lines);

        assertAmount("33.33", results.get(0).getMaterialCost());
        assertAmount("33.33", results.get(1).getMaterialCost());
        assertAmount("33.34", results.get(2).getMaterialCost());
        BigDecimal total = results.stream()
                .map(CostAllocationResult::getMaterialCost)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertAmount("100", total);
    }

    @Test
    @DisplayName("同一成本中心多笔归集按类型汇总后分摊")
    void shouldSumByCostType() {
        List<CostCollection> collections = List.of(
                CostCollection.create("202611", "C1", "MATERIAL", new BigDecimal("100"), null),
                CostCollection.create("202611", "C2", "MATERIAL", new BigDecimal("50"), null));
        List<CostAllocationLine> lines = List.of(
                CostAllocationLine.of(null, "P1", "产品一", BigDecimal.TEN, BigDecimal.ZERO));

        List<CostAllocationResult> results =
                CostAllocationCalculator.calculate("202611", collections, lines);

        assertAmount("150", results.get(0).getMaterialCost());
        assertAmount("150", results.get(0).getTotalCost());
    }

    @Test
    @DisplayName("分摊行非法时拒绝计算")
    void shouldRejectInvalidLines() {
        List<CostCollection> collections = List.of(
                CostCollection.create("202611", "C1", "MATERIAL", new BigDecimal("100"), null));
        assertEquals(ErpErrorCode.COST_INVALID, assertThrows(BizException.class,
                () -> CostAllocationCalculator.calculate("202611", collections, List.of())).getCode());
        assertEquals(ErpErrorCode.COST_INVALID, assertThrows(BizException.class,
                () -> CostAllocationCalculator.calculate("202611", collections, List.of(
                        CostAllocationLine.of(null, "P1", "产品一", BigDecimal.ZERO, BigDecimal.ZERO))))
                .getCode());
        assertEquals(ErpErrorCode.COST_INVALID, assertThrows(BizException.class,
                () -> CostAllocationCalculator.calculate("202611", collections, List.of(
                        CostAllocationLine.of(null, "P1", "产品一", BigDecimal.ONE, BigDecimal.ZERO),
                        CostAllocationLine.of(null, "P1", "产品一", BigDecimal.ONE, BigDecimal.ZERO))))
                .getCode());
    }

    @Test
    @DisplayName("归集期间格式非法或成本类型不认识时拒绝")
    void shouldRejectInvalidCollection() {
        assertEquals(ErpErrorCode.COST_INVALID, assertThrows(BizException.class,
                () -> CostCollection.create("2026-11", "C1", "MATERIAL", BigDecimal.TEN, null)).getCode());
        assertEquals(ErpErrorCode.COST_INVALID, assertThrows(BizException.class,
                () -> CostCollection.create("202611", "C1", "OTHER", BigDecimal.TEN, null)).getCode());
        assertEquals(ErpErrorCode.AMOUNT_INVALID, assertThrows(BizException.class,
                () -> CostCollection.create("202611", "C1", "MATERIAL", new BigDecimal("-1"), null)).getCode());
    }

    /**
     * 断言金额相等。
     *
     * @param expected 期望值
     * @param actual   实际值
     */
    private void assertAmount(String expected, BigDecimal actual) {
        assertEquals(0, actual.compareTo(new BigDecimal(expected)), "期望 " + expected + "，实际 " + actual);
    }
}
