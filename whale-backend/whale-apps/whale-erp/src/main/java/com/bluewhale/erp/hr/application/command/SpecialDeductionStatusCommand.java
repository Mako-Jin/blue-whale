package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 专项附加扣除启停命令。
 *
 * @author BlueWhale
 */
@Data
public class SpecialDeductionStatusCommand {

    /** 目标状态：ENABLED / DISABLED */
    @NotBlank
    private String status;
}
