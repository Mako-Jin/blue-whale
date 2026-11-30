package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

/**
 * 银行账户主数据。
 *
 * <p>不变量：账户编码、账户名称、开户行、银行账号非空；账户编码租户内唯一由仓储保证；
 * 状态仅允许启用或停用；币种为空时默认人民币。</p>
 *
 * @author BlueWhale
 */
@Data
public class BankAccount {

    /** 币种默认值 */
    private static final String DEFAULT_CURRENCY = "CNY";

    /** 主键 */
    private Long id;

    /** 账户编码 */
    private String accountNo;

    /** 账户名称 */
    private String accountName;

    /** 开户行 */
    private String bankName;

    /** 银行账号 */
    private String accountNumber;

    /** 币种 */
    private String currency;

    /** 状态：ENABLED 启用 / DISABLED 停用 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 新建银行账户，初始为启用状态。
     *
     * @param accountNo     账户编码
     * @param accountName   账户名称
     * @param bankName      开户行
     * @param accountNumber 银行账号
     * @param currency      币种（可空，默认 CNY）
     * @param remark        备注
     * @return 银行账户
     */
    public static BankAccount create(String accountNo, String accountName, String bankName,
                                     String accountNumber, String currency, String remark) {
        BankAccount account = new BankAccount();
        account.setAccountNo(requireText(accountNo, "账户编码"));
        account.setAccountName(requireText(accountName, "账户名称"));
        account.setBankName(requireText(bankName, "开户行"));
        account.setAccountNumber(requireText(accountNumber, "银行账号"));
        account.setCurrency(normalizeCurrency(currency));
        account.setStatus(FinanceStatus.BANK_ACCOUNT_ENABLED);
        account.setRemark(remark);
        return account;
    }

    /**
     * 修改账户基础信息（账户编码不可修改）。
     *
     * @param accountName   账户名称
     * @param bankName      开户行
     * @param accountNumber 银行账号
     * @param currency      币种
     * @param remark        备注
     */
    public void update(String accountName, String bankName, String accountNumber,
                       String currency, String remark) {
        setAccountName(requireText(accountName, "账户名称"));
        setBankName(requireText(bankName, "开户行"));
        setAccountNumber(requireText(accountNumber, "银行账号"));
        setCurrency(normalizeCurrency(currency));
        setRemark(remark);
    }

    /**
     * 变更账户状态。
     *
     * @param targetStatus 目标状态 ENABLED / DISABLED
     */
    public void changeStatus(String targetStatus) {
        if (!FinanceStatus.BANK_ACCOUNT_ENABLED.equals(targetStatus)
                && !FinanceStatus.BANK_ACCOUNT_DISABLED.equals(targetStatus)) {
            throw ErpErrorCode.exception(ErpErrorCode.FUND_INVALID, "账户状态仅支持 ENABLED / DISABLED");
        }
        setStatus(targetStatus);
    }

    /**
     * 规范化币种：空值默认人民币，统一大写。
     *
     * @param currency 币种
     * @return 币种
     */
    private static String normalizeCurrency(String currency) {
        return currency == null || currency.isBlank() ? DEFAULT_CURRENCY : currency.trim().toUpperCase();
    }

    /**
     * 校验文本非空。
     *
     * @param value 文本
     * @param field 字段名
     * @return 去空格后的文本
     */
    private static String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.FUND_INVALID, field + "不能为空");
        }
        return value.trim();
    }
}
