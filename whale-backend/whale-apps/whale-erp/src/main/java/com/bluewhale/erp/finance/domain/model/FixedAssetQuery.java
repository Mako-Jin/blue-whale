package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.query.PageQuery;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 固定资产分页查询条件。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
public class FixedAssetQuery extends PageQuery {

    private static final long serialVersionUID = 1L;

    /** 关键字（资产编号 / 名称 / 部门） */
    private String keyword;

    /** 状态：IN_USE / DISPOSED */
    private String status;
}
