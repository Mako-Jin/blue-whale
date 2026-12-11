package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 大屏 / 看板（草稿态）。
 *
 * <p>草稿只存布局与组件引用，发布时由发布链路把「图表 spec + 数据集字段快照」内联进
 * {@code bi_dashboard_version.snapshot_json}，运行态只读版本表。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiDashboard {

    /** 主键 */
    private Long id;

    /** 大屏编码（租户内唯一） */
    private String code;

    /** 大屏名称 */
    private String name;

    /** 布局模式：CANVAS / GRID */
    private String layoutMode;

    /** 设计稿宽 */
    private int designWidth;

    /** 设计稿高 */
    private int designHeight;

    /** 组件布局 JSON（草稿） */
    private String layoutJson;

    /** 主题 ID（主题 token 目前由布局内的 themeCode 承载，本字段预留） */
    private Long themeId;

    /** 所属目录 ID（目录树在 M2 之后启用） */
    private Long folderId;

    /** 状态：1 已发布 / 0 草稿 */
    private int status;

    /** 说明 */
    private String description;

    /** 行版本号（编辑保存乐观锁） */
    private long version;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
