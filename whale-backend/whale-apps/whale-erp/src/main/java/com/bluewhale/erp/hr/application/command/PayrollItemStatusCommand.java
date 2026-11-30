package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 自定义薪资项启停命令。
 *
 * @author BlueWhale
 */
@Data
public class PayrollItemStatusCommand {

    /** 目标状态：ENABLED / DISABLED */
    @NotBlank
    private String status;
}
