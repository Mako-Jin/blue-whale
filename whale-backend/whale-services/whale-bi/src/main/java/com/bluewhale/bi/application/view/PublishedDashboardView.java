package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 已发布大屏视图（只读快照，供查看页 / 嵌入页使用）。
 *
 * @author BlueWhale
 */
@Data
public class PublishedDashboardView {

    /** 大屏编码 */
    private String code;

    /** 大屏名称 */
    private String name;

    /** 布局模式 */
    private String layoutMode;

    /** 设计稿宽 */
    private int designWidth;

    /** 设计稿高 */
    private int designHeight;

    /** 归一化布局 JSON（含 themeCode / background / components） */
    private String layoutJson;

    /** 主题 ID（预留） */
    private Long themeId;

    /** 主题 token JSON（发布快照内联，缺失时回落当前主题） */
    private String themeTokensJson;

    /** 快照版本号 */
    private int versionNo;

    /** 发布时间 */
    private LocalDateTime publishedAt;
}
