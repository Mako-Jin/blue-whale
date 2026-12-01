package com.bluewhale.erp.analytics.domain.model;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/**
 * {@link BudgetFact} 单元测试。
 *
 * @author BlueWhale
 */
class BudgetFactTest {

    @Test
    @DisplayName("执行率按实际÷预算×100 计算并保留 4 位")
    void shouldComputeUsageRate() {
        BudgetFact fact = fact(new BigDecimal("1000"), new BigDecimal("1200"));

        assertEquals(new BigDecimal("120.0000"), fact.usageRate());
    }

    @Test
    @DisplayName("预算为零或空时不计算执行率")
    void shouldReturnNullWhenBudgetNotPositive() {
        assertNull(fact(BigDecimal.ZERO, new BigDecimal("10")).usageRate());
        assertNull(fact(new BigDecimal("-1"), new BigDecimal("10")).usageRate());
        assertNull(fact(null, new BigDecimal("10")).usageRate());
    }

    @Test
    @DisplayName("实际为空按零计算")
    void shouldTreatNullActualAsZero() {
        assertEquals(new BigDecimal("0.0000"), fact(new BigDecimal("100"), null).usageRate());
    }

    /**
     * 构造预算事实。
     *
     * @param budget 预算金额
     * @param actual 实际发生额
     * @return 预算事实
     */
    private BudgetFact fact(BigDecimal budget, BigDecimal actual) {
        BudgetFact fact = new BudgetFact();
        fact.setBudgetAmount(budget);
        fact.setActualAmount(actual);
        return fact;
    }
}
