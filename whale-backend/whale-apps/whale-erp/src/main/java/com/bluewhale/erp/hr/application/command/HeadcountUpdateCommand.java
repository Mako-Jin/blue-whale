package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Data;

/**
 * 编制调整命令（计划编制数与备注）。
 *
 * @author BlueWhale
 */
@Data
public class HeadcountUpdateCommand {

    /** 计划编制数 */
    @NotNull
    @Positive
    private Integer plannedCount;

    /** 备注 */
    private String remark;
}
