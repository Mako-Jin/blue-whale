package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 数据集实体，对应表 {@code bi_dataset}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_dataset")
public class BiDatasetPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 所属数据源ID */
    private Long datasourceId;

    /** 数据集编码 */
    private String datasetCode;

    /** 数据集名称 */
    private String datasetName;

    /** 取数模式：DIRECT / EXTRACT */
    private String sourceMode;

    /** 抽取宽表名（DIRECT 时必须能置空） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private String extractTable;

    /** 数据集 SQL */
    private String sqlText;

    /** 命名参数定义 */
    private String paramJson;

    /** 租户列 */
    private String tenantColumn;

    /** 范围类型 */
    private String scopeType;

    /** 范围列 */
    private String scopeColumn;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 说明 */
    private String description;
}
