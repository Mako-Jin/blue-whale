package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 招聘录用 Offer 实体，对应表 {@code erp_hr_offer}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_offer")
public class OfferEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 候选人主键 */
    private Long candidateId;

    /** 录用组织编码 */
    private String orgCode;

    /** 录用岗位 */
    private String position;

    /** 录用月薪 */
    private BigDecimal monthlySalary;

    /** 预计入职日期 */
    private LocalDate expectedHireDate;

    /** 试用期月数 */
    private Integer probationMonths;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
