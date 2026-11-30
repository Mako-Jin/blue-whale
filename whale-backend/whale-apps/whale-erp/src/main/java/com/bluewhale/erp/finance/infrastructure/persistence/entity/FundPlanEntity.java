package com.bluewhale.erp.finance.infrastructure.persistence.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;

/**
 * 资金计划实体，对应表 {@code erp_fin_fund_plan}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("erp_fin_fund_plan")
public class FundPlanEntity extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 银行账户 ID */
    private Long accountId;

    /** 银行账户编码快照 */
    private String accountNo;

    /** 银行账户名称快照 */
    private String accountName;

    /** 方向 IN / OUT */
    private String direction;

    /** 类别 */
    private String category;

    /** 计划金额 */
    private BigDecimal planAmount;

    /** 备注 */
    private String remark;
}
