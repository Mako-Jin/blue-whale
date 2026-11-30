package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link FundPlan} 单元测试。
 *
 * @author BlueWhale
 */
class FundPlanTest {

    @Test
    @DisplayName("新建资金计划：期间/方向/类别与金额规范化")
    void shouldCreateFundPlan() {
        FundPlan plan = FundPlan.create("202611", 1L, "BA001", "基本户",
                FinanceStatus.FUND_DIRECTION_IN, FinanceStatus.FUND_CATEGORY_OPERATING,
                new BigDecimal("1000.5"), "销售回款");

        assertEquals("202611", plan.getPeriodCode());
        assertEquals(1L, plan.getAccountId());
        assertEquals(FinanceStatus.FUND_DIRECTION_IN, plan.getDirection());
        assertEquals(FinanceStatus.FUND_CATEGORY_OPERATING, plan.getCategory());
        assertAmount("1000.50", plan.getPlanAmount());
    }

    @Test
    @DisplayName("新建资金计划：期间、账户、方向、类别非法时拒绝")
    void shouldRejectInvalidFundPlan() {
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> FundPlan.create("2026-11", 1L, "BA001", "基本户",
                        FinanceStatus.FUND_DIRECTION_IN, FinanceStatus.FUND_CATEGORY_OPERATING,
                        BigDecimal.TEN, null)).getCode());
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> FundPlan.create("202611", null, "BA001", "基本户",
                        FinanceStatus.FUND_DIRECTION_IN, FinanceStatus.FUND_CATEGORY_OPERATING,
                        BigDecimal.TEN, null)).getCode());
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> FundPlan.create("202611", 1L, "BA001", "基本户",
                        "SIDEWAYS", FinanceStatus.FUND_CATEGORY_OPERATING, BigDecimal.TEN, null)).getCode());
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> FundPlan.create("202611", 1L, "BA001", "基本户",
                        FinanceStatus.FUND_DIRECTION_IN, "OTHER", BigDecimal.TEN, null)).getCode());
    }

    @Test
    @DisplayName("新建资金计划：负数金额按金额错误码拒绝")
    void shouldRejectNegativeAmount() {
        assertEquals(ErpErrorCode.AMOUNT_INVALID, assertThrows(BizException.class,
                () -> FundPlan.create("202611", 1L, "BA001", "基本户",
                        FinanceStatus.FUND_DIRECTION_IN, FinanceStatus.FUND_CATEGORY_OPERATING,
                        new BigDecimal("-0.01"), null)).getCode());
    }

    @Test
    @DisplayName("更新资金计划：刷新账户快照与计划金额")
    void shouldUpdateFundPlan() {
        FundPlan plan = FundPlan.create("202611", 1L, "BA001", "基本户",
                FinanceStatus.FUND_DIRECTION_OUT, FinanceStatus.FUND_CATEGORY_INVESTING,
                new BigDecimal("100"), "old");

        plan.update("BA001", "基本户-调整", new BigDecimal("200"), "new");

        assertEquals("基本户-调整", plan.getAccountName());
        assertAmount("200.00", plan.getPlanAmount());
        assertEquals("new", plan.getRemark());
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
