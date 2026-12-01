package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 绩效联动调薪建议实体，对应表 {@code erp_hr_salary_adjustment}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_salary_adjustment")
public class SalaryAdjustmentEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 绩效周期主键 */
    private Long cycleId;

    /** 绩效周期编号快照 */
    private String cycleNo;

    /** 调薪年度 */
    private Integer adjustYear;

    /** 绩效等级快照 */
    private String grade;

    /** 调薪前月基本工资 */
    private BigDecimal currentBaseSalary;

    /** 调薪比例 */
    private BigDecimal adjustRatio;

    /** 调薪金额 */
    private BigDecimal adjustAmount;

    /** 调薪后月基本工资 */
    private BigDecimal newBaseSalary;

    /** 状态 */
    private String status;

    /** 生效日期 */
    private LocalDate effectiveDate;

    /** 备注 */
    private String remark;
}
