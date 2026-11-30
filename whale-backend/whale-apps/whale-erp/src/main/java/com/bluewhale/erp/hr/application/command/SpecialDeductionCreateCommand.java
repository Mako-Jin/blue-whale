package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 专项附加扣除建档命令。
 *
 * @author BlueWhale
 */
@Data
public class SpecialDeductionCreateCommand {

    /** 员工编号 */
    @NotBlank
    private String employeeNo;

    /** 扣除类型 */
    @NotBlank
    private String deductionType;

    /** 每月扣除金额 */
    @NotNull
    @DecimalMin("0")
    private BigDecimal monthlyAmount;

    /** 备注 */
    private String remark;
}
