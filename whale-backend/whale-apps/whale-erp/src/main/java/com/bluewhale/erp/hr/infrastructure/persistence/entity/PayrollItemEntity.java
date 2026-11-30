package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 自定义薪资项实体，对应表 {@code erp_hr_payroll_item}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_payroll_item")
public class PayrollItemEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 薪资项编码 */
    private String itemCode;

    /** 薪资项名称 */
    private String itemName;

    /** 类型 */
    private String itemType;

    /** 默认金额 */
    private BigDecimal amount;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
