package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 工资条薪资项明细实体，对应表 {@code erp_hr_payslip_item}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_payslip_item")
public class PayslipItemEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 工资条主键 */
    private Long payslipId;

    /** 薪资项编码快照 */
    private String itemCode;

    /** 薪资项名称快照 */
    private String itemName;

    /** 类型 */
    private String itemType;

    /** 金额快照 */
    private BigDecimal amount;
}
