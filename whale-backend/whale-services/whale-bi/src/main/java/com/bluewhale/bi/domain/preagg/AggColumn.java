package com.bluewhale.bi.domain.preagg;

import com.bluewhale.bi.domain.model.AggregateType;

/**
 * 汇总表的一列：维度列或度量列。
 *
 * <p>维度列保留原始类型，度量列类型由聚合方式决定（COUNT → BIGINT，SUM → DECIMAL）；
 * {@code agg} 为空表示这是维度列。</p>
 *
 * @param key 列名（已通过标识符白名单）
 * @param sqlType 数据源列类型名（用于映射 DDL 类型）
 * @param agg 预计算聚合；维度列为 {@code null}
 * @author BlueWhale
 */
public record AggColumn(String key, String sqlType, AggregateType agg) {

    /**
     * 是否为维度列。
     *
     * @return 维度列返回 {@code true}
     */
    public boolean dimension() {
        return agg == null;
    }
}
