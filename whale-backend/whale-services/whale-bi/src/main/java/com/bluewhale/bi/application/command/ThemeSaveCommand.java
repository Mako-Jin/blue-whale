package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 主题保存命令（新建与编辑共用）。
 *
 * @author BlueWhale
 */
@Data
public class ThemeSaveCommand {

    /** 主题编码：小写字母开头，可含数字与下划线 */
    @NotBlank(message = "主题编码不能为空")
    @Pattern(regexp = "^[a-z][a-z0-9_]{1,63}$", message = "主题编码须小写字母开头，长度 2-64")
    private String code;

    /** 主题名称 */
    @NotBlank(message = "主题名称不能为空")
    @Size(max = 128, message = "主题名称最多 128 个字符")
    private String name;

    /** 主题 token JSON（必须是 JSON 对象） */
    @Size(max = 20000, message = "主题 token 过大")
    private String tokensJson;

    /** 是否默认主题 */
    private Boolean isDefault;

    /** 状态：1 启用 / 0 停用（为空按启用处理） */
    private Integer status;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;

    /** 读取时的行版本号（编辑必填，乐观锁） */
    private Long version;
}
