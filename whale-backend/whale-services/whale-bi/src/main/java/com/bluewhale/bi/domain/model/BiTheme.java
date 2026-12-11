package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 主题与色板（对应表 {@code bi_theme}）。
 *
 * <p>主题只承载 token（背景、主色、色板、字号），不承载 CSS 文本；大屏引用主题后
 * 仍可在组件级覆盖样式，回退顺序为「组件覆盖 → 主题 → 系统默认」。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiTheme {

    /** 主键 */
    private Long id;

    /** 租户ID */
    private Long tenantId;

    /** 主题编码（租户内唯一） */
    private String code;

    /** 主题名称 */
    private String name;

    /** 主题 token JSON */
    private String tokensJson;

    /** 是否默认主题 */
    private boolean isDefault;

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
