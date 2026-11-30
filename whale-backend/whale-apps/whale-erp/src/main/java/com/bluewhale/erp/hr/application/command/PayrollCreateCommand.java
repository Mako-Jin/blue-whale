package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 新建薪资批次命令。
 *
 * @author BlueWhale
 */
@Data
public class PayrollCreateCommand {

    /** 薪资期间（YYYY-MM，租户内唯一） */
    @NotBlank
    private String period;

    /** 结算币种（默认 CNY） */
    @Pattern(regexp = "^[A-Za-z]{3}$", message = "币种应为 3 位字母代码")
    private String currency;

    /** 本币兑结算币种汇率（默认 1） */
    @DecimalMin(value = "0.000001")
    private BigDecimal exchangeRate;

    /** 备注 */
    private String remark;
}
