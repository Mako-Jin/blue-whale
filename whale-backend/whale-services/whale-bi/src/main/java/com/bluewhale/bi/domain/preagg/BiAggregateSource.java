package com.bluewhale.bi.domain.preagg;

import com.bluewhale.bi.domain.model.AggregateType;

import java.util.Map;

/**
 * 预聚合命中结果：把派生表来源换成汇总表，并给出度量的二次聚合方式。
 *
 * @param table 汇总表名（已通过白名单校验）
 * @param measureAggs 度量字段键（小写）→ 二次聚合方式；
 *                    汇总表里 {@code COUNT} 存的是计数，二次聚合必须是 {@code SUM}
 * @author BlueWhale
 */
public record BiAggregateSource(String table, Map<String, AggregateType> measureAggs) {
}
