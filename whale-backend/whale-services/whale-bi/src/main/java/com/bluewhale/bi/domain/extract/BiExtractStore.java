package com.bluewhale.bi.domain.extract;

import com.bluewhale.bi.domain.model.BiDatasetField;

import java.math.BigDecimal;
import java.util.List;

/**
 * 抽取宽表存储端口（读写 {@code bluewhale_bi} 自有库）。
 *
 * <p>实现方负责：按数据集字段建宽表、按租户删除窗口内旧数据、批量写入、对账计数与合计。
 * 表名与列名调用方必须先用 {@link BiExtractNames} 校验，实现方只接受已校验标识符。</p>
 *
 * @author BlueWhale
 */
public interface BiExtractStore {

    /**
     * 建宽表：不存在则创建；列结构变化则重建（返回 {@link EnsureResult#REBUILT}）。
     *
     * @param table 宽表名
     * @param fields 数据集字段（决定列与类型）
     * @param tenantColumn 租户列
     * @param watermarkField 水位字段（可空，非空时建索引）
     * @return 建表结果
     */
    EnsureResult ensureTable(String table, List<BiDatasetField> fields, String tenantColumn,
                             String watermarkField);

    /**
     * 清空指定租户在宽表内的全部数据（全量覆盖前调用）。
     *
     * @param table 宽表名
     * @param tenantColumn 租户列
     * @param tenantId 租户
     * @return 删除行数
     */
    int deleteAll(String table, String tenantColumn, long tenantId);

    /**
     * 删除指定租户水位不早于给定值的数据（增量重跑幂等）。
     *
     * @param table 宽表名
     * @param tenantColumn 租户列
     * @param tenantId 租户
     * @param watermarkField 水位字段
     * @param watermark 水位下界（含）
     * @return 删除行数
     */
    int deleteSince(String table, String tenantColumn, long tenantId, String watermarkField,
                    String watermark);

    /**
     * 批量写入。
     *
     * @param table 宽表名
     * @param fields 数据集字段（列顺序与行值对齐）
     * @param rows 数据行
     * @return 写入行数
     */
    int insertBatch(String table, List<BiDatasetField> fields, List<List<Object>> rows);

    /**
     * 统计宽表内某租户的行数。
     *
     * @param table 宽表名
     * @param tenantColumn 租户列
     * @param tenantId 租户
     * @return 行数
     */
    long countRows(String table, String tenantColumn, long tenantId);

    /**
     * 汇总宽表内某租户某个数值列。
     *
     * @param table 宽表名
     * @param tenantColumn 租户列
     * @param tenantId 租户
     * @param column 数值列
     * @return 合计；无数据返回 {@code null}
     */
    BigDecimal sumColumn(String table, String tenantColumn, long tenantId, String column);

    /**
     * 删除宽表（仅允许 {@code bi_ext_} 前缀）。
     *
     * @param table 宽表名
     */
    void dropTable(String table);

    /**
     * 建表结果。
     */
    enum EnsureResult {

        /** 新创建 */
        CREATED,

        /** 列结构变化后重建（历史水位需要重置） */
        REBUILT,

        /** 已存在且列结构一致 */
        KEPT
    }
}
