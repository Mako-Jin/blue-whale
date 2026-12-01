package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 考勤打卡登记命令。
 *
 * @author BlueWhale
 */
@Data
public class AttendancePunchSaveCommand {

    /** 员工编号 */
    @NotBlank
    private String employeeNo;

    /** 打卡时间 */
    @NotNull
    private LocalDateTime punchTime;

    /** 打卡类型：IN / OUT */
    @NotBlank
    private String punchType;

    /** 备注 */
    private String remark;
}
