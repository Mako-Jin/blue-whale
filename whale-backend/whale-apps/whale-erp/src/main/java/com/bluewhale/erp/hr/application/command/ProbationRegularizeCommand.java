package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.LocalDate;

/**
 * 员工转正命令。
 *
 * @author BlueWhale
 */
@Data
public class ProbationRegularizeCommand {

    /** 转正日期 */
    @NotNull
    private LocalDate date;
}
