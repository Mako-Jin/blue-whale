package com.bluewhale.erp.finance.domain.model;

import com.bluewhale.common.core.query.PageQuery;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * 票据分页查询条件。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
public class NoteQuery extends PageQuery {

    private static final long serialVersionUID = 1L;

    /** 关键字（票号 / 往来方模糊） */
    private String keyword;

    /** 票据类型 RECEIVABLE / PAYABLE */
    private String noteType;

    /** 状态 */
    private String status;
}
