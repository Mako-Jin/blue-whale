package com.bluewhale.erp.hr.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;

/**
 * 劳动合同实体，对应表 {@code erp_hr_contract}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_hr_contract")
public class ContractEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 合同编号 */
    private String contractNo;

    /** 员工编号 */
    private String employeeNo;

    /** 员工姓名快照 */
    private String employeeName;

    /** 合同类型 */
    private String contractType;

    /** 合同开始日期 */
    private LocalDate startDate;

    /** 合同结束日期 */
    private LocalDate endDate;

    /** 签订日期 */
    private LocalDate signDate;

    /** 状态 */
    private String status;

    /** 终止日期 */
    private LocalDate terminatedDate;

    /** 终止原因 */
    private String terminationReason;

    /** 备注 */
    private String remark;

    /** 合同档案附件地址 */
    private String attachmentUrl;
}
