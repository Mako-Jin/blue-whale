package com.bluewhale.erp.finance.application.command;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 固定资产建卡命令。
 *
 * @author BlueWhale
 */
@Data
public class FixedAssetCreateCommand {

    /** 资产编号 */
    @NotBlank
    private String assetNo;

    /** 资产名称 */
    @NotBlank
    private String name;

    /** 资产类别 */
    private String category;

    /** 使用部门 */
    private String department;

    /** 存放地点 */
    private String location;

    /** 购入日期 */
    @NotNull
    private LocalDate acquisitionDate;

    /** 原值 */
    @NotNull
    @DecimalMin(value = "0.01")
    private BigDecimal originalCost;

    /** 残值率（0–1） */
    @DecimalMin(value = "0")
    @DecimalMax(value = "0.9999")
    private BigDecimal salvageRate;

    /** 预计使用月数 */
    @NotNull
    @Min(1)
    private Integer usefulLifeMonths;

    /** 购入资金来源科目（可为空，默认银行存款） */
    private String fundingAccount;

    /** 备注 */
    private String remark;

    /** 是否同时生成购入凭证（默认 true） */
    private Boolean postVoucher;
}
