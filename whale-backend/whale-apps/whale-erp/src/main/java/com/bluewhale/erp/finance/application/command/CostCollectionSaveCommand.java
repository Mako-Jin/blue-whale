package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 成本归集录入命令。
 *
 * @author BlueWhale
 */
@Data
public class CostCollectionSaveCommand {

    /** 期间 yyyyMM */
    @NotBlank
    private String periodCode;

    /** 成本中心 */
    @NotBlank
    private String costCenter;

    /** 成本类型：MATERIAL / LABOR / OVERHEAD */
    @NotBlank
    private String costType;

    /** 归集金额 */
    @NotNull
    @DecimalMin(value = "0")
    private BigDecimal amount;

    /** 备注 */
    private String remark;
}
