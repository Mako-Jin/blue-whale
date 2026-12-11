package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 大屏元信息更新命令（名称 / 布局模式 / 设计尺寸 / 说明）。
 *
 * @author BlueWhale
 */
@Data
public class DashboardUpdateCommand {

    /** 大屏名称 */
    @NotBlank(message = "大屏名称不能为空")
    @Size(max = 128, message = "大屏名称最多 128 个字符")
    private String name;

    /** 布局模式 */
    @NotBlank(message = "布局模式不能为空")
    @Pattern(regexp = "^(CANVAS|GRID)$", message = "布局模式只能是 CANVAS 或 GRID")
    private String layoutMode;

    /** 设计稿宽 */
    @NotNull(message = "设计稿宽不能为空")
    @Min(value = 320, message = "设计稿宽最小 320")
    @Max(value = 5120, message = "设计稿宽最大 5120")
    private Integer designWidth;

    /** 设计稿高 */
    @NotNull(message = "设计稿高不能为空")
    @Min(value = 200, message = "设计稿高最小 200")
    @Max(value = 2880, message = "设计稿高最大 2880")
    private Integer designHeight;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;

    /** 主题 ID（为空表示不绑定主题） */
    private Long themeId;

    /** 目录 ID（为空表示根目录） */
    private Long folderId;

    /** 读取时的行版本号（乐观锁） */
    @NotNull(message = "版本号不能为空")
    private Long version;
}
