package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 岗位建档命令。
 *
 * @author BlueWhale
 */
@Data
public class PositionCreateCommand {

    /** 岗位编码 */
    @NotBlank
    private String positionCode;

    /** 岗位名称 */
    @NotBlank
    private String positionName;

    /** 职级 */
    @NotBlank
    private String jobLevel;

    /** 职级序列 */
    private String jobFamily;

    /** 所属组织编码 */
    private String orgCode;

    /** 备注 */
    private String remark;
}
