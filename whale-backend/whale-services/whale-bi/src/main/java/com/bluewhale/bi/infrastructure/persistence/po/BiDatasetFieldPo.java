package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 数据集字段实体，对应表 {@code bi_dataset_field}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_dataset_field")
public class BiDatasetFieldPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 所属数据集ID */
    private Long datasetId;

    /** 字段键（结果集列标签） */
    private String fieldKey;

    /** 字段显示名 */
    private String fieldLabel;

    /** 数据源列类型名（VARCHAR / DECIMAL / DATETIME 等） */
    private String sqlType;

    /** 字段类型：DIMENSION / MEASURE / TIME / DETAIL */
    private String fieldType;

    /** 默认聚合 */
    private String aggDefault;

    /** 数字格式 */
    private String format;

    /** 单位 */
    private String unit;

    /** 是否敏感字段：1 是 / 0 否（sensitive 是 MySQL 8.0 保留字，列名加 _flag 后缀） */
    private Integer sensitiveFlag;

    /** 排序号 */
    private Integer sortNo;
}
