package com.bluewhale.bi.domain.model;

import lombok.Data;

/**
 * 查询结果列描述。
 *
 * @author BlueWhale
 */
@Data
public class BiQueryColumn {

    /** 列键（结果集列标签） */
    private String key;

    /** 列显示名 */
    private String label;

    /** 数据源列类型名（VARCHAR / DECIMAL / DATETIME 等） */
    private String type;

    /** 来源数据集字段键（图表编译时填充，预览接口为空） */
    private String field;

    /** 字段角色：DIMENSION / MEASURE / TIME / DETAIL（图表编译时填充） */
    private String role;

    /** 聚合函数编码（维度列与预览接口为空） */
    private String agg;

    /** 展示格式（可选） */
    private String format;
}
