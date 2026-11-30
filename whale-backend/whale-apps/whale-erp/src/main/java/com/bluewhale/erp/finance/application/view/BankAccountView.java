package com.bluewhale.erp.finance.application.view;

import com.bluewhale.erp.finance.domain.model.BankAccount;
import lombok.Data;

/**
 * 银行账户视图。
 *
 * @author BlueWhale
 */
@Data
public class BankAccountView {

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

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;

    /**
     * 由领域对象构建视图。
     *
     * @param account 银行账户
     * @return 视图
     */
    public static BankAccountView of(BankAccount account) {
        BankAccountView view = new BankAccountView();
        view.setId(account.getId());
        view.setAccountNo(account.getAccountNo());
        view.setAccountName(account.getAccountName());
        view.setBankName(account.getBankName());
        view.setAccountNumber(account.getAccountNumber());
        view.setCurrency(account.getCurrency());
        view.setStatus(account.getStatus());
        view.setRemark(account.getRemark());
        return view;
    }
}
