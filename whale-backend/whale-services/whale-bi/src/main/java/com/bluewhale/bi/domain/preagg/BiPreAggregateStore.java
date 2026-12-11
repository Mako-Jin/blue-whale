package com.bluewhale.bi.domain.preagg;

import java.util.List;

/**
 * 预聚合汇总表存储端口（读写 {@code bluewhale_bi} 自有库）。
 *
 * <p>实现方负责：按列定义建汇总表、按租户「先删后写」刷新、计数与删表。
 * 表名与列名调用方必须先用 {@link BiPreAggregateNames} 校验，实现方只接受已校验标识符。</p>
 *
 * @author BlueWhale
 */
public interface BiPreAggregateStore {

    /**
     * 建汇总表：不存在则创建；列结构变化则重建。
     *
     * @param table 汇总表名
     * @param tenantColumn 租户列
     * @param columns 列定义（维度在前、度量在后）
     * @return 建表结果
     */
    EnsureResult ensureTable(String table, String tenantColumn, List<AggColumn> columns);

    /**
     * 刷新：删除该租户的旧数据后批量写入（同一事务内完成）。
     *
     * @param table 汇总表名
     * @param tenantColumn 租户列
     * @param columns 列定义（顺序与行值对齐）
     * @param tenantId 租户
     * @param rows 数据行
     * @return 写入行数
     */
    int replace(String table, String tenantColumn, List<AggColumn> columns, long tenantId,
                List<List<Object>> rows);

    /**
     * 统计汇总表内某租户的行数。
     *
     * @param table 汇总表名
     * @param tenantColumn 租户列
     * @param tenantId 租户
     * @return 行数
     */
    long countRows(String table, String tenantColumn, long tenantId);

    /**
     * 删除汇总表（仅允许 {@code bi_agg_} 前缀）。
     *
     * @param table 汇总表名
     */
    void dropTable(String table);

    /**
     * 建表结果。
     */
    enum EnsureResult {

        /** 新创建 */
        CREATED,

        /** 列结构变化后重建 */
        REBUILT,

        /** 已存在且列结构一致 */
        KEPT
    }
}
