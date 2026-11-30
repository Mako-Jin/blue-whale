package com.bluewhale.erp.hr.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 候选人建档命令。
 *
 * @author BlueWhale
 */
@Data
public class CandidateCreateCommand {

    /** 姓名 */
    @NotBlank
    private String name;

    /** 性别：MALE / FEMALE / UNKNOWN */
    private String gender;

    /** 手机号 */
    private String phone;

    /** 邮箱 */
    private String email;

    /** 应聘岗位 */
    private String applyPosition;

    /** 意向组织编码 */
    private String orgCode;

    /** 来源 */
    private String source;

    /** 期望月薪 */
    @PositiveOrZero
    private BigDecimal expectedSalary;

    /** 备注 */
    private String remark;
}
