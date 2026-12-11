package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 大屏布局保存命令（编辑器的唯一写入口）。
 *
 * <p>布局 JSON 由服务端解析、白名单校验后重新序列化落库；前端多传的未知字段
 * 不会进入数据库。</p>
 *
 * @author BlueWhale
 */
@Data
public class DashboardLayoutCommand {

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

    /** 布局 JSON（themeCode/background/components） */
    @NotBlank(message = "布局不能为空")
    @Size(max = 200000, message = "布局配置过大")
    private String layoutJson;

    /** 读取时的行版本号（乐观锁） */
    @NotNull(message = "版本号不能为空")
    private Long version;
}
