package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 编制启停命令。
 *
 * @author BlueWhale
 */
@Data
public class HeadcountStatusCommand {

    /** 目标状态：ENABLED / DISABLED */
    @NotBlank
    private String status;
}
