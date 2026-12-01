package com.bluewhale.erp.analytics.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;

/**
 * 预算事实只读实体，对应只读视图 {@code v_erp_bi_budget_fact}。
 *
 * @author BlueWhale
 */
@Data
@TableName("v_erp_bi_budget_fact")
public class BudgetFactEntity {

    /** 期间 yyyyMM */
    private String periodCode;

    /** 科目编码 */
    private String accountCode;

    /** 科目名称 */
    private String accountName;

    /** 预算金额 */
    private BigDecimal budgetAmount;

    /** 实际发生额 */
    private BigDecimal actualAmount;
}
