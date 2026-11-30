package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 预算编制保存命令。
 *
 * @author BlueWhale
 */
@Data
public class BudgetSaveCommand {

    /** 期间 yyyyMM */
    @NotBlank
    private String periodCode;

    /** 科目编码 */
    @NotBlank
    private String accountCode;

    /** 科目名称 */
    @NotBlank
    private String accountName;

    /** 部门（可空，空表示全公司） */
    private String department;

    /** 预算金额 */
    @NotNull
    @DecimalMin(value = "0")
    private BigDecimal budgetAmount;

    /** 备注 */
    private String remark;
}
