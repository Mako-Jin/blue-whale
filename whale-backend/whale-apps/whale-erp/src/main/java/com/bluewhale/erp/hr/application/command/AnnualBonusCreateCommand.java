package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 年终奖建档命令。
 *
 * @author BlueWhale
 */
@Data
public class AnnualBonusCreateCommand {

    /** 员工编号 */
    @NotBlank
    private String employeeNo;

    /** 奖金所属年度 */
    @NotNull
    @Min(2000)
    @Max(2100)
    private Integer bonusYear;

    /** 奖金金额 */
    @NotNull
    @DecimalMin("0.01")
    private BigDecimal amount;

    /** 备注 */
    private String remark;
}
