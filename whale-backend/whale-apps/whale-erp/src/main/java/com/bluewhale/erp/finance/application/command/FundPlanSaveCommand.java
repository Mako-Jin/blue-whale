package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 资金计划保存命令。
 *
 * @author BlueWhale
 */
@Data
public class FundPlanSaveCommand {

    /** 期间 yyyyMM */
    @NotBlank
    private String periodCode;

    /** 银行账户 ID */
    @NotNull
    private Long accountId;

    /** 方向 IN / OUT */
    @NotBlank
    private String direction;

    /** 类别 OPERATING / INVESTING / FINANCING */
    @NotBlank
    private String category;

    /** 计划金额 */
    @NotNull
    @DecimalMin(value = "0")
    private BigDecimal planAmount;

    /** 备注 */
    private String remark;
}
