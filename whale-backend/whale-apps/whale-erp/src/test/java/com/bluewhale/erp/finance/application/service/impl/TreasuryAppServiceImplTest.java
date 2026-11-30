package com.bluewhale.erp.finance.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import com.bluewhale.erp.finance.application.command.BankAccountSaveCommand;
import com.bluewhale.erp.finance.application.command.FundPlanSaveCommand;
import com.bluewhale.erp.finance.domain.model.BankAccount;
import com.bluewhale.erp.finance.domain.model.FinanceStatus;
import com.bluewhale.erp.finance.domain.model.FundPlan;
import com.bluewhale.erp.finance.domain.model.Payable;
import com.bluewhale.erp.finance.domain.model.Receivable;
import com.bluewhale.erp.finance.domain.repository.BankAccountRepository;
import com.bluewhale.erp.finance.domain.repository.FundPlanRepository;
import com.bluewhale.erp.finance.domain.repository.PayableRepository;
import com.bluewhale.erp.finance.domain.repository.ReceivableRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link TreasuryAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class TreasuryAppServiceImplTest {

    private final BankAccountRepository bankAccountRepository = mock(BankAccountRepository.class);

    private final FundPlanRepository fundPlanRepository = mock(FundPlanRepository.class);

    private final ReceivableRepository receivableRepository = mock(ReceivableRepository.class);

    private final PayableRepository payableRepository = mock(PayableRepository.class);

    private final TreasuryAppServiceImpl service = new TreasuryAppServiceImpl(
            bankAccountRepository, fundPlanRepository, receivableRepository, payableRepository);

    @Test
    @DisplayName("银行账户新增：编码未占用时写入")
    void shouldInsertBankAccount() {
        when(bankAccountRepository.findByAccountNo("BA001")).thenReturn(Optional.empty());

        var view = service.saveBankAccount(bankAccountCommand("BA001"));

        assertEquals("BA001", view.getAccountNo());
        assertEquals(FinanceStatus.BANK_ACCOUNT_ENABLED, view.getStatus());
        verify(bankAccountRepository).insert(any(BankAccount.class));
    }

    @Test
    @DisplayName("银行账户新增：编码重复时拒绝")
    void shouldRejectDuplicateBankAccount() {
        when(bankAccountRepository.findByAccountNo("BA001")).thenReturn(Optional.of(
                BankAccount.create("BA001", "基本户", "招商银行", "6225", null, null)));

        BizException exception = assertThrows(BizException.class,
                () -> service.saveBankAccount(bankAccountCommand("BA001")));

        assertEquals(ErpErrorCode.BANK_ACCOUNT_CODE_CONFLICT, exception.getCode());
        verify(bankAccountRepository, never()).insert(any());
    }

    @Test
    @DisplayName("银行账户启停：存在则更新状态")
    void shouldChangeBankAccountStatus() {
        BankAccount account = BankAccount.create("BA001", "基本户", "招商银行", "6225", null, null);
        account.setId(8L);
        when(bankAccountRepository.findById(8L)).thenReturn(Optional.of(account));

        var view = service.changeBankAccountStatus(8L, FinanceStatus.BANK_ACCOUNT_DISABLED);

        assertEquals(FinanceStatus.BANK_ACCOUNT_DISABLED, view.getStatus());
        verify(bankAccountRepository).update(account);
    }

    @Test
    @DisplayName("银行账户启停：不存在时拒绝")
    void shouldRejectMissingBankAccount() {
        when(bankAccountRepository.findById(9L)).thenReturn(Optional.empty());

        assertEquals(ErpErrorCode.BANK_ACCOUNT_NOT_FOUND, assertThrows(BizException.class,
                () -> service.changeBankAccountStatus(9L, FinanceStatus.BANK_ACCOUNT_DISABLED)).getCode());
    }

    @Test
    @DisplayName("资金计划：同键不存在时新增并快照账户信息")
    void shouldInsertFundPlan() {
        when(bankAccountRepository.findById(1L)).thenReturn(Optional.of(enabledAccount()));
        when(fundPlanRepository.find("202611", 1L, FinanceStatus.FUND_DIRECTION_IN,
                FinanceStatus.FUND_CATEGORY_OPERATING)).thenReturn(Optional.empty());

        var view = service.saveFundPlan(fundPlanCommand("IN", "OPERATING", "500"));

        assertEquals("BA001", view.getAccountNo());
        assertEquals("基本户", view.getAccountName());
        verify(fundPlanRepository).insert(any(FundPlan.class));
    }

    @Test
    @DisplayName("资金计划：同键已存在时更新金额")
    void shouldUpdateExistingFundPlan() {
        FundPlan existing = FundPlan.create("202611", 1L, "BA001", "基本户",
                FinanceStatus.FUND_DIRECTION_IN, FinanceStatus.FUND_CATEGORY_OPERATING,
                new BigDecimal("300"), "old");
        existing.setId(5L);
        when(bankAccountRepository.findById(1L)).thenReturn(Optional.of(enabledAccount()));
        when(fundPlanRepository.find("202611", 1L, FinanceStatus.FUND_DIRECTION_IN,
                FinanceStatus.FUND_CATEGORY_OPERATING)).thenReturn(Optional.of(existing));

        var view = service.saveFundPlan(fundPlanCommand("IN", "OPERATING", "800"));

        assertEquals(5L, view.getId());
        assertAmount("800", view.getPlanAmount());
        verify(fundPlanRepository).update(existing);
        verify(fundPlanRepository, never()).insert(any());
    }

    @Test
    @DisplayName("资金计划：账户停用时拒绝")
    void shouldRejectDisabledAccount() {
        BankAccount disabled = enabledAccount();
        disabled.changeStatus(FinanceStatus.BANK_ACCOUNT_DISABLED);
        when(bankAccountRepository.findById(1L)).thenReturn(Optional.of(disabled));

        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> service.saveFundPlan(fundPlanCommand("IN", "OPERATING", "500"))).getCode());
    }

    @Test
    @DisplayName("现金流预测：计划与到期应收应付按期间汇总")
    void shouldSummarizeCashFlow() {
        when(fundPlanRepository.listByPeriod("202611")).thenReturn(List.of(
                FundPlan.create("202611", 1L, "BA001", "基本户", FinanceStatus.FUND_DIRECTION_IN,
                        FinanceStatus.FUND_CATEGORY_OPERATING, new BigDecimal("1000"), null),
                FundPlan.create("202611", 1L, "BA001", "基本户", FinanceStatus.FUND_DIRECTION_OUT,
                        FinanceStatus.FUND_CATEGORY_INVESTING, new BigDecimal("400"), null)));
        when(receivableRepository.listOutstanding()).thenReturn(List.of(
                receivable("AR001", "客户甲", "2026-11-10", "300"),
                receivable("AR002", "客户乙", "2026-12-05", "999")));
        when(payableRepository.listOutstanding()).thenReturn(List.of(
                payable("AP001", "供应商甲", "2026-11-20", "200"),
                payable("AP002", "供应商乙", "2026-10-20", "888")));

        var view = service.cashFlow("202611");

        assertAmount("1000", view.getPlanInflow());
        assertAmount("400", view.getPlanOutflow());
        assertAmount("600", view.getPlanNet());
        assertAmount("300", view.getReceivableDue());
        assertAmount("200", view.getPayableDue());
        assertAmount("1300", view.getTotalInflow());
        assertAmount("600", view.getTotalOutflow());
        assertAmount("700", view.getNetCashFlow());
        assertEquals(1, view.getReceivables().size());
        assertEquals("AR001", view.getReceivables().get(0).getDocNo());
        assertEquals(1, view.getPayables().size());
        assertEquals("AP001", view.getPayables().get(0).getDocNo());
    }

    @Test
    @DisplayName("现金流预测：期间非法时拒绝")
    void shouldRejectInvalidPeriod() {
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> service.cashFlow("2026-11")).getCode());
    }

    /**
     * 构造启用状态的银行账户。
     *
     * @return 银行账户
     */
    private BankAccount enabledAccount() {
        BankAccount account = BankAccount.create("BA001", "基本户", "招商银行", "6225", null, null);
        account.setId(1L);
        return account;
    }

    /**
     * 构造银行账户新增命令。
     *
     * @param accountNo 账户编码
     * @return 命令
     */
    private BankAccountSaveCommand bankAccountCommand(String accountNo) {
        BankAccountSaveCommand command = new BankAccountSaveCommand();
        command.setAccountNo(accountNo);
        command.setAccountName("基本户");
        command.setBankName("招商银行");
        command.setAccountNumber("6225");
        return command;
    }

    /**
     * 构造资金计划保存命令。
     *
     * @param direction 方向
     * @param category  类别
     * @param amount    计划金额
     * @return 命令
     */
    private FundPlanSaveCommand fundPlanCommand(String direction, String category, String amount) {
        FundPlanSaveCommand command = new FundPlanSaveCommand();
        command.setPeriodCode("202611");
        command.setAccountId(1L);
        command.setDirection(direction);
        command.setCategory(category);
        command.setPlanAmount(new BigDecimal(amount));
        return command;
    }

    /**
     * 构造应收单。
     *
     * @param docNo     单号
     * @param customer  客户
     * @param dueDate   到期日
     * @param amount    金额
     * @return 应收单
     */
    private Receivable receivable(String docNo, String customer, String dueDate, String amount) {
        Receivable receivable = new Receivable();
        receivable.setDocNo(docNo);
        receivable.setCustomerName(customer);
        receivable.setDueDate(LocalDate.parse(dueDate));
        receivable.setAmount(new BigDecimal(amount));
        receivable.setSettledAmount(BigDecimal.ZERO);
        receivable.setBadDebtAmount(BigDecimal.ZERO);
        return receivable;
    }

    /**
     * 构造应付单。
     *
     * @param docNo    单号
     * @param supplier 供应商
     * @param dueDate  到期日
     * @param amount   金额
     * @return 应付单
     */
    private Payable payable(String docNo, String supplier, String dueDate, String amount) {
        Payable payable = new Payable();
        payable.setDocNo(docNo);
        payable.setSupplierName(supplier);
        payable.setDueDate(LocalDate.parse(dueDate));
        payable.setAmount(new BigDecimal(amount));
        payable.setSettledAmount(BigDecimal.ZERO);
        return payable;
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
