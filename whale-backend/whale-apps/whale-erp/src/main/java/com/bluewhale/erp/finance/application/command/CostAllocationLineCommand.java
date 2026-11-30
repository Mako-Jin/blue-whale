package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 成本分摊产品行命令。
 *
 * @author BlueWhale
 */
@Data
public class CostAllocationLineCommand {

    /** 产品物料ID（可空） */
    private Long productItemId;

    /** 产品编码 */
    @NotBlank
    private String productCode;

    /** 产品名称 */
    @NotBlank
    private String productName;

    /** 完工数量 */
    @NotNull
    @DecimalMin(value = "0.0001")
    private BigDecimal quantity;

    /** 标准单位成本 */
    @DecimalMin(value = "0")
    private BigDecimal standardUnitCost;
}
