package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 班次启停命令。
 *
 * @author BlueWhale
 */
@Data
public class ShiftStatusCommand {

    /** 目标状态：ENABLED / DISABLED */
    @NotBlank
    private String status;
}
