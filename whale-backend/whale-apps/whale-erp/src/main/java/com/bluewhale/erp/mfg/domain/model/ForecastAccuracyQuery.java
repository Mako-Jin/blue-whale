package com.bluewhale.erp.mfg.domain.model;

import lombok.Data;

/**
 * 预测准确率回算查询条件。
 *
 * @author BlueWhale
 */
@Data
public class ForecastAccuracyQuery {

    /** 预测期间（YYYY-MM，必填） */
    private String period;

    /** 物料关键字：编码或名称 */
    private String keyword;
}
