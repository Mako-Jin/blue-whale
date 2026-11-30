package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link Budget} 单元测试。
 *
 * @author BlueWhale
 */
class BudgetTest {

    @Test
    @DisplayName("新建预算：期间与金额规范化，部门为空统一为空串")
    void shouldCreateBudget() {
        Budget budget = Budget.create("202611", "6602", "管理费用", null, new BigDecimal("1000"), "remark");

        assertEquals("202611", budget.getPeriodCode());
        assertEquals("6602", budget.getAccountCode());
        assertEquals("管理费用", budget.getAccountName());
        assertEquals("", budget.getDepartment());
        assertAmount("1000", budget.getBudgetAmount());
    }

    @Test
    @DisplayName("新建预算：期间格式非法、科目为空时拒绝")
    void shouldRejectInvalidBudget() {
        assertEquals(ErpErrorCode.BUDGET_INVALID, assertThrows(BizException.class,
                () -> Budget.create("2026-11", "6602", "管理费用", null, BigDecimal.TEN, null)).getCode());
        assertEquals(ErpErrorCode.BUDGET_INVALID, assertThrows(BizException.class,
                () -> Budget.create("202611", " ", "管理费用", null, BigDecimal.TEN, null)).getCode());
        assertEquals(ErpErrorCode.BUDGET_INVALID, assertThrows(BizException.class,
                () -> Budget.create("202611", "6602", null, null, BigDecimal.TEN, null)).getCode());
    }

    @Test
    @DisplayName("新建预算：负数金额按金额错误码拒绝")
    void shouldRejectNegativeAmount() {
        assertEquals(ErpErrorCode.AMOUNT_INVALID, assertThrows(BizException.class,
                () -> Budget.create("202611", "6602", "管理费用", null, new BigDecimal("-1"), null)).getCode());
    }

    @Test
    @DisplayName("更新预算：只允许改名称、金额与备注")
    void shouldUpdateBudget() {
        Budget budget = Budget.create("202611", "6602", "管理费用", "财务部", new BigDecimal("1000"), "old");

        budget.update("管理费用-调整", new BigDecimal("1200"), "new");

        assertEquals("管理费用-调整", budget.getAccountName());
        assertAmount("1200", budget.getBudgetAmount());
        assertEquals("new", budget.getRemark());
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
