package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 薪资年度汇算实体，对应表 {@code erp_hr_annual_settlement}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_annual_settlement")
public class AnnualSettlementEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 纳税年度 */
    private Integer taxYear;

    /** 年度综合所得 */
    private BigDecimal totalIncome;

    /** 年度社保个人部分 */
    private BigDecimal totalSocialInsurance;

    /** 年度公积金个人部分 */
    private BigDecimal totalHousingFund;

    /** 年度专项附加扣除 */
    private BigDecimal totalSpecialDeduction;

    /** 年度已预扣税额 */
    private BigDecimal totalTaxWithheld;

    /** 年度基本减除费用 */
    private BigDecimal annualThreshold;

    /** 年度应纳税所得额 */
    private BigDecimal annualTaxable;

    /** 年度应纳税额 */
    private BigDecimal annualTax;

    /** 应补（正）/应退（负）税额 */
    private BigDecimal settleAmount;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
