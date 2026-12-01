package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 保养工单派工命令。
 *
 * @author BlueWhale
 */
@Data
public class MaintenanceOrderAssignCommand {

    /** 维修人 */
    @NotBlank
    @Size(max = 64)
    private String assignee;
}
