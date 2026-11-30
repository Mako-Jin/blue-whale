package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 年终奖实体，对应表 {@code erp_hr_annual_bonus}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_annual_bonus")
public class AnnualBonusEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 年终奖单号 */
    private String bonusNo;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 奖金所属年度 */
    private Integer bonusYear;

    /** 奖金金额 */
    private BigDecimal amount;

    /** 单独计税个税 */
    private BigDecimal tax;

    /** 实发金额 */
    private BigDecimal netAmount;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
