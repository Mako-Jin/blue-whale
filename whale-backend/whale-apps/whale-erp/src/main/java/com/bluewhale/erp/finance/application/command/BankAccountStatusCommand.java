package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 银行账户状态变更命令。
 *
 * @author BlueWhale
 */
@Data
public class BankAccountStatusCommand {

    /** 目标状态 ENABLED / DISABLED */
    @NotBlank
    private String status;
}
