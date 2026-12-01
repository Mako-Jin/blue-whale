package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

/**
 * 量具借出登记命令。
 *
 * @author BlueWhale
 */
@Data
public class ToolLoanSaveCommand {

    /** 量具编号 */
    @NotBlank
    private String toolNo;

    /** 借用人 */
    @NotBlank
    private String borrower;

    /** 借出日期 */
    @NotNull
    private LocalDate loanDate;

    /** 预计归还日期 */
    private LocalDate expectedReturnDate;

    /** 备注 */
    private String remark;
}
