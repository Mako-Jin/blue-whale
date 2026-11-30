package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 专项附加扣除实体，对应表 {@code erp_hr_special_deduction}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_special_deduction")
public class SpecialDeductionEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 员工编号 */
    private String employeeNo;

    /** 扣除类型 */
    private String deductionType;

    /** 每月扣除金额 */
    private BigDecimal monthlyAmount;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
