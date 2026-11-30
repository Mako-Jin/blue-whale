package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalTime;

/**
 * 班次建档命令。
 *
 * @author BlueWhale
 */
@Data
public class ShiftCreateCommand {

    /** 班次编码 */
    @NotBlank
    private String shiftCode;

    /** 班次名称 */
    @NotBlank
    private String name;

    /** 上班时间 */
    @NotNull
    private LocalTime startTime;

    /** 下班时间 */
    @NotNull
    private LocalTime endTime;

    /** 标准工时（小时） */
    @NotNull
    @Positive
    private BigDecimal workHours;

    /** 备注 */
    private String remark;
}
