package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 大屏新建命令。
 *
 * <p>新建只落元信息，布局由编辑器通过 {@code save-layout} 单独提交；
 * 这样可以避免新建时传一份空布局又把版本号推进。</p>
 *
 * @author BlueWhale
 */
@Data
public class DashboardSaveCommand {

    /** 大屏编码：小写字母开头，可含数字与下划线 */
    @NotBlank(message = "大屏编码不能为空")
    @Pattern(regexp = "^[a-z][a-z0-9_]{1,63}$", message = "大屏编码须小写字母开头，长度 2-64")
    private String code;

    /** 大屏名称 */
    @NotBlank(message = "大屏名称不能为空")
    @Size(max = 128, message = "大屏名称最多 128 个字符")
    private String name;

    /** 布局模式 */
    @NotBlank(message = "布局模式不能为空")
    @Pattern(regexp = "^(CANVAS|GRID)$", message = "布局模式只能是 CANVAS 或 GRID")
    private String layoutMode = "CANVAS";

    /** 设计稿宽 */
    @Min(value = 320, message = "设计稿宽最小 320")
    @Max(value = 5120, message = "设计稿宽最大 5120")
    private Integer designWidth = 1920;

    /** 设计稿高 */
    @Min(value = 200, message = "设计稿高最小 200")
    @Max(value = 2880, message = "设计稿高最大 2880")
    private Integer designHeight = 1080;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;
}
