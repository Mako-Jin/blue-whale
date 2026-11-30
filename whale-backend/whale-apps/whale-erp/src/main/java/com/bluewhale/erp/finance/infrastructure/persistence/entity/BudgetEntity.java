package com.bluewhale.erp.finance.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 预算编制实体，对应表 {@code erp_fin_budget}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_fin_budget")
public class BudgetEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 科目编码 */
    private String accountCode;

    /** 科目名称快照 */
    private String accountName;

    /** 部门（空表示全公司） */
    private String department;

    /** 预算金额 */
    private BigDecimal budgetAmount;

    /** 备注 */
    private String remark;
}
