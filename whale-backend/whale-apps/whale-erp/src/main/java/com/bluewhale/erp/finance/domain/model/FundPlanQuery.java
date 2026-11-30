package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.query.PageQuery;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 资金计划分页查询条件。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
public class FundPlanQuery extends PageQuery {

    private static final long serialVersionUID = 1L;

    /** 期间 yyyyMM */
    private String periodCode;

    /** 银行账户 ID */
    private Long accountId;

    /** 方向 IN / OUT */
    private String direction;

    /** 类别 */
    private String category;
}
