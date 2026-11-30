package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Offer 接受后的入职办理命令。
 *
 * @author BlueWhale
 */
@Data
public class HireCommand {

    /** 员工编号 */
    @NotBlank
    private String employeeNo;

    /** 入职日期 */
    @NotNull
    private LocalDate hireDate;

    /** 月基本工资（为空取 Offer 月薪） */
    @PositiveOrZero
    private BigDecimal baseSalary;

    /** 备注 */
    private String remark;
}
