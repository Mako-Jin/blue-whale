package com.bluewhale.erp.finance.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 票据实体，对应表 {@code erp_fin_note}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_fin_note")
public class NoteEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 票据号码 */
    private String noteNo;

    /** 票据类型 RECEIVABLE / PAYABLE */
    private String noteType;

    /** 往来方名称 */
    private String counterpartyName;

    /** 承兑行 */
    private String bankName;

    /** 票面金额 */
    private BigDecimal faceAmount;

    /** 出票日 */
    private LocalDate issueDate;

    /** 到期日 */
    private LocalDate dueDate;

    /** 状态 */
    private String status;

    /** 备注 */
    private String remark;
}
