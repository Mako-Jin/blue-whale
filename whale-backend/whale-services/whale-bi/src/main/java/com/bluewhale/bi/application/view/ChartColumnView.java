package com.bluewhale.bi.application.view;

import lombok.Data;

/**
 * 图表数据列视图。
 *
 * <p>{@code field} / {@code agg} / {@code role} 是图表渲染的关键元数据：前端据此把
 * 结果列映射到维度轴与度量系列，不再依赖列键的命名约定。</p>
 *
 * @author BlueWhale
 */
@Data
public class ChartColumnView {

    /** 列键（编译层生成的稳定别名） */
    private String key;

    /** 列显示名 */
    private String label;

    /** 数据源列类型名 */
    private String type;

    /** 来源数据集字段键 */
    private String field;

    /** 字段角色 */
    private String role;

    /** 聚合函数编码（维度列为空） */
    private String agg;

    /** 展示格式 */
    private String format;
}
