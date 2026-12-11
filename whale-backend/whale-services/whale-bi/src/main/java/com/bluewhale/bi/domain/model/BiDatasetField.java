package com.bluewhale.bi.domain.model;

import lombok.Data;

/**
 * 数据集字段元数据（字段发现的落库单元）。
 *
 * @author BlueWhale
 */
@Data
public class BiDatasetField {

    /** 主键 */
    private Long id;

    /** 所属数据集 ID */
    private Long datasetId;

    /** 字段键（结果集列标签） */
    private String fieldKey;

    /** 字段显示名 */
    private String fieldLabel;

    /** 数据源列类型名（VARCHAR / DECIMAL / DATETIME 等） */
    private String sqlType;

    /** 字段角色 */
    private DatasetFieldType fieldType;

    /** 默认聚合：SUM/AVG/COUNT/MAX/MIN */
    private String aggDefault;

    /** 数字格式 */
    private String format;

    /** 单位 */
    private String unit;

    /** 是否敏感字段 */
    private boolean sensitive;

    /** 排序号（结果集列顺序） */
    private int sortNo;
}
