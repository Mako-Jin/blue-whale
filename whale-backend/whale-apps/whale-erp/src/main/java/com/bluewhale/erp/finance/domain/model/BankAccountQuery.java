package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.query.PageQuery;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 银行账户分页查询条件。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
public class BankAccountQuery extends PageQuery {

    private static final long serialVersionUID = 1L;

    /** 关键字（账户编码 / 名称 / 开户行模糊） */
    private String keyword;

    /** 状态 */
    private String status;
}
