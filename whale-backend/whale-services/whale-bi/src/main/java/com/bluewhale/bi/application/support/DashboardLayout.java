package com.bluewhale.bi.application.support;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 大屏布局（草稿与发布快照共用同一结构）。
 *
 * <p>布局只承载「位置 + 组件引用 + 组件级样式」，不承载任何 SQL、脚本或 HTML。</p>
 *
 * @author BlueWhale
 */
@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class DashboardLayout {

    /** 主题编码（前端内置 token 主题，组件级样式可覆盖） */
    private String themeCode;

    /** 画布背景（十六进制颜色，可空表示跟随主题） */
    private String background;

    /** 组件列表 */
    private List<DashboardComponent> components = new ArrayList<>();
}
