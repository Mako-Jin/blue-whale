package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * {@link BankAccount} 单元测试。
 *
 * @author BlueWhale
 */
class BankAccountTest {

    @Test
    @DisplayName("新建账户：初始启用、币种默认人民币")
    void shouldCreateEnabledAccountWithDefaultCurrency() {
        BankAccount account = BankAccount.create("BA001", "基本户", "招商银行", "6225880000000001", null, "备注");

        assertEquals("BA001", account.getAccountNo());
        assertEquals("基本户", account.getAccountName());
        assertEquals("CNY", account.getCurrency());
        assertEquals(FinanceStatus.BANK_ACCOUNT_ENABLED, account.getStatus());
    }

    @Test
    @DisplayName("新建账户：必填项为空时按资金错误码拒绝")
    void shouldRejectBlankRequiredFields() {
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> BankAccount.create(" ", "基本户", "招商银行", "6225", null, null)).getCode());
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> BankAccount.create("BA001", null, "招商银行", "6225", null, null)).getCode());
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> BankAccount.create("BA001", "基本户", null, "6225", null, null)).getCode());
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> BankAccount.create("BA001", "基本户", "招商银行", " ", null, null)).getCode());
    }

    @Test
    @DisplayName("修改与启停：账户编码不可改，状态仅允许启用/停用")
    void shouldUpdateAndChangeStatus() {
        BankAccount account = BankAccount.create("BA001", "基本户", "招商银行", "6225", "usd", null);

        account.update("一般户", "工商银行", "6222000000000002", null, "变更");
        account.changeStatus(FinanceStatus.BANK_ACCOUNT_DISABLED);

        assertEquals("BA001", account.getAccountNo());
        assertEquals("一般户", account.getAccountName());
        assertEquals("工商银行", account.getBankName());
        assertEquals("CNY", account.getCurrency());
        assertEquals(FinanceStatus.BANK_ACCOUNT_DISABLED, account.getStatus());
        assertEquals(ErpErrorCode.FUND_INVALID, assertThrows(BizException.class,
                () -> account.changeStatus("FROZEN")).getCode());
    }
}
