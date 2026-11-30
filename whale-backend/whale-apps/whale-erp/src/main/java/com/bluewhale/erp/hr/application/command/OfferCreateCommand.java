package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Offer 创建命令。
 *
 * @author BlueWhale
 */
@Data
public class OfferCreateCommand {

    /** 录用组织编码 */
    @NotBlank
    private String orgCode;

    /** 录用岗位 */
    @NotBlank
    private String position;

    /** 录用月薪 */
    @NotNull
    @DecimalMin(value = "0", inclusive = false)
    private BigDecimal monthlySalary;

    /** 预计入职日期 */
    @NotNull
    private LocalDate expectedHireDate;

    /** 试用期月数 */
    @PositiveOrZero
    private Integer probationMonths;

    /** 备注 */
    private String remark;
}
