package com.bluewhale.bi.domain.model;

/**
 * 数据集字段类型。
 *
 * <p>由字段发现的 JDBC 类型映射而来：数值 → {@link #MEASURE}，日期时间 → {@link #TIME}，
 * 其余 → {@link #DIMENSION}；{@link #DETAIL} 供设计者手工改型为明细列。</p>
 *
 * @author BlueWhale
 */
public enum DatasetFieldType {

    /** 维度 */
    DIMENSION,

    /** 度量 */
    MEASURE,

    /** 时间 */
    TIME,

    /** 明细 */
    DETAIL
}
