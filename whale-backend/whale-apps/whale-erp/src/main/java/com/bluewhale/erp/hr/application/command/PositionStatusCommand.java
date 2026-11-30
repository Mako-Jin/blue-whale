package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 岗位启停命令。
 *
 * @author BlueWhale
 */
@Data
public class PositionStatusCommand {

    /** 目标状态：ENABLED / DISABLED */
    @NotBlank
    private String status;
}
