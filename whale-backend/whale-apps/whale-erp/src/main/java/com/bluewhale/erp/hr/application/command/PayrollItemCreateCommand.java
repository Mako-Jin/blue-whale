package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 自定义薪资项建档命令。
 *
 * @author BlueWhale
 */
@Data
public class PayrollItemCreateCommand {

    /** 薪资项编码 */
    @NotBlank
    private String itemCode;

    /** 薪资项名称 */
    @NotBlank
    private String itemName;

    /** 类型：EARNING / DEDUCTION */
    @NotBlank
    private String itemType;

    /** 默认金额 */
    @NotNull
    @DecimalMin("0")
    private BigDecimal amount;

    /** 备注 */
    private String remark;
}
