package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 主题视图。
 *
 * @author BlueWhale
 */
@Data
public class ThemeView {

    /** 主键 */
    private Long id;

    /** 主题编码 */
    private String code;

    /** 主题名称 */
    private String name;

    /** 主题 token JSON */
    private String tokensJson;

    /** 是否默认主题 */
    private boolean defaultTheme;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 说明 */
    private String description;

    /** 行版本号 */
    private long version;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
