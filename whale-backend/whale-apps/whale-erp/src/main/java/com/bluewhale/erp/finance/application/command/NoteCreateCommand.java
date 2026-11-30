package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 票据录入命令。
 *
 * @author BlueWhale
 */
@Data
public class NoteCreateCommand {

    /** 票据号码 */
    @NotBlank
    private String noteNo;

    /** 票据类型 RECEIVABLE / PAYABLE */
    @NotBlank
    private String noteType;

    /** 往来方名称 */
    @NotBlank
    private String counterpartyName;

    /** 承兑行 */
    @NotBlank
    private String bankName;

    /** 票面金额 */
    @NotNull
    @DecimalMin(value = "0", inclusive = false)
    private BigDecimal faceAmount;

    /** 出票日 */
    @NotNull
    private LocalDate issueDate;

    /** 到期日 */
    @NotNull
    private LocalDate dueDate;

    /** 备注 */
    private String remark;
}
