package com.bluewhale.bi.domain.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 预聚合度量：数据集字段 + 预计算时使用的聚合函数。
 *
 * <p>汇总表里的列名就是 {@code field}，列值是该聚合在「维度组合」上的结果；
 * 图表命中汇总表时再按可加性做二次聚合（SUM/COUNT → SUM，MAX → MAX，MIN → MIN）。</p>
 *
 * @author BlueWhale
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PreAggregateMeasure {

    /** 数据集字段键 */
    private String field;

    /** 预计算聚合编码：SUM / COUNT / MAX / MIN */
    private String agg;
}
