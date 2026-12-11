package com.bluewhale.bi.domain.model;

import lombok.Data;

/**
 * 图表度量槽位：字段 + 聚合函数。
 *
 * @author BlueWhale
 */
@Data
public class ChartMeasure {

    /** 数据集字段键 */
    private String field;

    /** 聚合函数编码：SUM / AVG / COUNT / COUNT_DISTINCT / MAX / MIN */
    private String agg;
}
