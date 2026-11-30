package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.BudgetSaveCommand;
import com.bluewhale.erp.finance.domain.model.Budget;
import com.bluewhale.erp.finance.domain.model.VoucherLine;
import com.bluewhale.erp.finance.domain.repository.BudgetRepository;
import com.bluewhale.erp.finance.domain.repository.VoucherRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link BudgetAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class BudgetAppServiceImplTest {

    private final BudgetRepository budgetRepository = mock(BudgetRepository.class);

    private final VoucherRepository voucherRepository = mock(VoucherRepository.class);

    private final BudgetAppServiceImpl service =
            new BudgetAppServiceImpl(budgetRepository, voucherRepository);

    @Test
    @DisplayName("预算保存：首次按期间+科目+部门新增")
    void shouldInsertNewBudget() {
        when(budgetRepository.find("202611", "6602", "")).thenReturn(Optional.empty());

        var view = service.save(command("202611", "6602", "管理费用", null, "1000"));

        assertAmount("1000", view.getBudgetAmount());
        assertEquals("", view.getDepartment());
        verify(budgetRepository).insert(any(Budget.class));
        verify(budgetRepository, never()).update(any());
    }

    @Test
    @DisplayName("预算保存：同键已存在时更新金额")
    void shouldUpdateExistingBudget() {
        Budget existing = Budget.create("202611", "6602", "管理费用", "财务部",
                new BigDecimal("1000"), "old");
        existing.setId(9L);
        when(budgetRepository.find("202611", "6602", "财务部")).thenReturn(Optional.of(existing));

        var view = service.save(command("202611", "6602", "管理费用-调整", "财务部", "1500"));

        assertEquals(9L, view.getId());
        assertAmount("1500", view.getBudgetAmount());
        assertEquals("管理费用-调整", view.getAccountName());
        verify(budgetRepository).update(existing);
        verify(budgetRepository, never()).insert(any());
    }

    @Test
    @DisplayName("执行对比：按科目汇总借方净额并计算执行率与差额")
    void shouldCompareExecution() {
        when(budgetRepository.listByPeriod("202611")).thenReturn(List.of(
                Budget.create("202611", "6602", "管理费用", "", new BigDecimal("1000"), null)));
        when(voucherRepository.listPostedLines(isNull(), eq("202611"), eq("202611"))).thenReturn(List.of(
                line("6602", "800", "100"),
                line("6602", "200", "0")));

        var views = service.execution("202611");

        assertEquals(1, views.size());
        var view = views.get(0);
        assertAmount("900", view.getActualAmount());
        assertAmount("0.9", view.getExecutionRate());
        assertAmount("100", view.getVariance());
        assertFalse(view.isOverBudget());
    }

    @Test
    @DisplayName("执行对比：实际超过预算标记超支且差额为负")
    void shouldMarkOverBudget() {
        when(budgetRepository.listByPeriod("202611")).thenReturn(List.of(
                Budget.create("202611", "6602", "管理费用", "", new BigDecimal("500"), null)));
        when(voucherRepository.listPostedLines(isNull(), eq("202611"), eq("202611"))).thenReturn(List.of(
                line("6602", "600", "0")));

        var view = service.execution("202611").get(0);

        assertTrue(view.isOverBudget());
        assertAmount("-100", view.getVariance());
    }

    @Test
    @DisplayName("执行对比：预算为 0 时不计算执行率，无发生额按 0 处理")
    void shouldSkipRateWhenBudgetZero() {
        when(budgetRepository.listByPeriod("202611")).thenReturn(List.of(
                Budget.create("202611", "6602", "管理费用", "", BigDecimal.ZERO, null)));
        when(voucherRepository.listPostedLines(anyString(), anyString(), anyString())).thenReturn(List.of());

        var view = service.execution("202611").get(0);

        assertNull(view.getExecutionRate());
        assertAmount("0", view.getActualAmount());
        assertAmount("0", view.getVariance());
    }

    @Test
    @DisplayName("执行对比：期间格式非法时拒绝")
    void shouldRejectInvalidPeriod() {
        BizException exception = assertThrows(BizException.class, () -> service.execution("2026-11"));

        assertEquals(ErpErrorCode.BUDGET_INVALID, exception.getCode());
    }

    /**
     * 构造预算保存命令。
     *
     * @param period   期间
     * @param code     科目编码
     * @param name     科目名称
     * @param dept     部门
     * @param amount   预算金额
     * @return 命令
     */
    private BudgetSaveCommand command(String period, String code, String name, String dept, String amount) {
        BudgetSaveCommand command = new BudgetSaveCommand();
        command.setPeriodCode(period);
        command.setAccountCode(code);
        command.setAccountName(name);
        command.setDepartment(dept);
        command.setBudgetAmount(new BigDecimal(amount));
        return command;
    }

    /**
     * 构造凭证分录。
     *
     * @param account 科目编码
     * @param debit   借方金额
     * @param credit  贷方金额
     * @return 分录
     */
    private VoucherLine line(String account, String debit, String credit) {
        VoucherLine line = new VoucherLine();
        line.setAccountCode(account);
        line.setDebitAmount(new BigDecimal(debit));
        line.setCreditAmount(new BigDecimal(credit));
        return line;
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
