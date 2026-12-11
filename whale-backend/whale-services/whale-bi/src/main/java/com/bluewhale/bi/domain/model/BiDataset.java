package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 数据集（开发态）：一条受限 SQL + 租户/范围契约。
 *
 * <p>字段命名与前端契约一致（{@code code} / {@code name}），落库列名仍是
 * {@code dataset_code} / {@code dataset_name}。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiDataset {

    /** 主键 */
    private Long id;

    /** 所属数据源 ID */
    private Long datasourceId;

    /** 数据集编码（租户内唯一） */
    private String code;

    /** 数据集名称 */
    private String name;

    /** 取数模式：DIRECT 直连 / EXTRACT 抽取（M0 固定 DIRECT） */
    private String sourceMode;

    /** 数据集 SQL（单条 SELECT） */
    private String sqlText;

    /** 命名参数定义（M0 不支持占位参数） */
    private String paramJson;

    /** 租户列（结果列必须包含，默认 tenant_id） */
    private String tenantColumn;

    /** 范围类型：TENANT / ALL */
    private String scopeType;

    /** 范围列（M0 不使用） */
    private String scopeColumn;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 说明 */
    private String description;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
