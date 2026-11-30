package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

/**
 * 排班保存命令（按员工 + 日期 upsert）。
 *
 * @author BlueWhale
 */
@Data
public class ScheduleSaveCommand {

    /** 员工编号 */
    @NotBlank
    private String employeeNo;

    /** 排班日期 */
    @NotNull
    private LocalDate workDate;

    /** 班次编码 */
    @NotBlank
    private String shiftCode;

    /** 备注 */
    private String remark;
}
