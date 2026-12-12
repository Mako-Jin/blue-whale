package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 开放应用编辑命令（行版本乐观锁）。
 *
 * @author BlueWhale
 */
@Data
public class OpenAppUpdateCommand {

    /** 应用名称 */
    @NotBlank(message = "应用名称不能为空")
    @Size(max = 128, message = "应用名称最多 128 个字符")
    private String appName;

    /** 最大数据范围：TENANT / ALL */
    @Size(max = 16, message = "数据范围最多 16 个字符")
    private String maxScope;

    /** 数据集白名单（逗号分隔；最多 200 个） */
    @Size(max = 4096, message = "数据集白名单最多 4096 个字符")
    private String datasetWhitelist;

    /** 限流（次/分钟） */
    @Min(value = 1, message = "限流最小为 1 次/分钟")
    @Max(value = 6000, message = "限流最大为 6000 次/分钟")
    private Integer rateLimit;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;

    /** 读取时的行版本号 */
    @NotNull(message = "版本号不能为空")
    private Long version;
}
