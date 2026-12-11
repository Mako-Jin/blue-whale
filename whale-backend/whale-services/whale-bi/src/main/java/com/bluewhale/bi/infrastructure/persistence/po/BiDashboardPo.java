package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.FieldStrategy;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 大屏实体，对应表 {@code bi_dashboard}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_dashboard")
public class BiDashboardPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
    private Long tenantId;

    /** 大屏编码 */
    private String dashboardCode;

    /** 大屏名称 */
    private String dashboardName;

    /** 布局模式：CANVAS / GRID */
    private String layoutMode;

    /** 设计稿宽 */
    private Integer designWidth;

    /** 设计稿高 */
    private Integer designHeight;

    /** 组件布局 JSON */
    private String layoutJson;

    /** 主题ID（允许置空：解绑主题时显式写 NULL） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Long themeId;

    /** 所属目录ID（允许置空：移出目录时显式写 NULL） */
    @TableField(updateStrategy = FieldStrategy.ALWAYS)
    private Long folderId;

    /** 状态：1 已发布 / 0 草稿 */
    private Integer status;

    /** 说明 */
    private String description;

    /** 行版本号（乐观锁） */
    @Version
    private Long version;
}
