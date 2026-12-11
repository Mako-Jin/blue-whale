package com.bluewhale.bi.application.view;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 已发布大屏渲染数据视图。
 *
 * @author BlueWhale
 */
@Data
public class DashboardDataView {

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

    /** 归一化布局 JSON */
    private String layoutJson;

    /** 主题 ID（预留） */
    private Long themeId;

    /** 主题 token JSON（发布快照内联，缺失时回落当前主题） */
    private String themeTokensJson;

    /** 快照版本号 */
    private int versionNo;

    /** 组件数据（仅图表组件） */
    private List<DashboardComponentDataView> components = new ArrayList<>();
}
