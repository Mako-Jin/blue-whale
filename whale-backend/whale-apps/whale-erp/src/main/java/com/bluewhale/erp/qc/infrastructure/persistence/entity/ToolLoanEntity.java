package com.bluewhale.erp.qc.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;

/**
 * 量具借还记录实体，对应表 {@code erp_qc_tool_loan}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_qc_tool_loan")
public class ToolLoanEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 借还单号 */
    private String loanNo;

    /** 量具编号 */
    private String toolNo;

    /** 借用人 */
    private String borrower;

    /** 借出日期 */
    private LocalDate loanDate;

    /** 预计归还日期 */
    private LocalDate expectedReturnDate;

    /** 实际归还日期 */
    private LocalDate actualReturnDate;

    /** 借还状态 */
    private String status;

    /** 备注 */
    private String remark;
}
