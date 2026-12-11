package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 大屏复制命令（复制草稿布局，不复制发布版本）。
 *
 * @author BlueWhale
 */
@Data
public class DashboardCopyCommand {

    /** 新大屏编码 */
    @NotBlank(message = "大屏编码不能为空")
    @Pattern(regexp = "^[a-z][a-z0-9_]{1,63}$", message = "大屏编码须小写字母开头，长度 2-64")
    private String code;

    /** 新大屏名称 */
    @NotBlank(message = "大屏名称不能为空")
    @Size(max = 128, message = "大屏名称最多 128 个字符")
    private String name;
}
