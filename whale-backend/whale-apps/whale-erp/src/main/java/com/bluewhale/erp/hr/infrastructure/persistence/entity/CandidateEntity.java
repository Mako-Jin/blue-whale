package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 招聘候选人实体，对应表 {@code erp_hr_candidate}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_candidate")
public class CandidateEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 候选人编号 */
    private String candidateNo;

    /** 姓名 */
    private String name;

    /** 性别 */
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
    private BigDecimal expectedSalary;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
