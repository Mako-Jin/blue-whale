package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 银行账户新增命令。
 *
 * @author BlueWhale
 */
@Data
public class BankAccountSaveCommand {

    /** 账户编码 */
    @NotBlank
    private String accountNo;

    /** 账户名称 */
    @NotBlank
    private String accountName;

    /** 开户行 */
    @NotBlank
    private String bankName;

    /** 银行账号 */
    @NotBlank
    private String accountNumber;

    /** 币种（可空，默认 CNY） */
    private String currency;

    /** 备注 */
    private String remark;
}
