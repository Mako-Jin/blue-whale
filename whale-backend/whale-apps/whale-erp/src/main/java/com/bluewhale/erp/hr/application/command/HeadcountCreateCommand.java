package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Data;

/**
 * 编制建档命令。
 *
 * @author BlueWhale
 */
@Data
public class HeadcountCreateCommand {

    /** 组织编码 */
    @NotBlank
    private String orgCode;

    /** 岗位名称 */
    @NotBlank
    private String position;

    /** 计划编制数 */
    @NotNull
    @Positive
    private Integer plannedCount;

    /** 备注 */
    private String remark;
}
