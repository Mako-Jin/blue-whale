package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 数据集视图（与前端契约字段一致）。
 *
 * @author BlueWhale
 */
@Data
public class DatasetView {

    /** 主键 */
    private Long id;

    /** 数据集编码 */
    private String code;

    /** 数据集名称 */
    private String name;

    /** 所属数据源 */
    private Long datasourceId;

    /** 所属数据源编码（展示用） */
    private String datasourceCode;

    /** 所属数据源名称（展示用） */
    private String datasourceName;

    /** 取数模式：DIRECT / EXTRACT */
    private String sourceMode;

    /** 抽取宽表名（DIRECT 为空） */
    private String extractTable;

    /** 数据集 SQL */
    private String sqlText;

    /** 租户列 */
    private String tenantColumn;

    /** 范围类型 */
    private String scopeType;

    /** 范围列（SELF/DEPT 必填） */
    private String scopeColumn;

    /** 说明 */
    private String description;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 更新时间 */
    private LocalDateTime updateTime;

    /** 字段明细（仅详情接口返回；列表接口为空） */
    private List<DatasetFieldView> fields;
}
