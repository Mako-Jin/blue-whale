package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 大屏视图（与前端契约字段一致）。
 *
 * @author BlueWhale
 */
@Data
public class DashboardView {

    /** 主键 */
    private Long id;

    /** 大屏编码 */
    private String code;

    /** 大屏名称 */
    private String name;

    /** 布局模式：CANVAS / GRID */
    private String layoutMode;

    /** 设计稿宽 */
    private int designWidth;

    /** 设计稿高 */
    private int designHeight;

    /** 组件布局 JSON */
    private String layoutJson;

    /** 主题 ID（预留） */
    private Long themeId;

    /** 主题 token JSON（编辑态预览用，缺失表示未绑定主题） */
    private String themeTokensJson;

    /** 所属目录 ID（预留） */
    private Long folderId;

    /** 状态：1 已发布 / 0 草稿 */
    private int status;

    /** 说明 */
    private String description;

    /** 行版本号（保存时回传做乐观锁） */
    private long version;

    /** 最新发布版本号（从未发布为空） */
    private Integer publishedVersionNo;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
