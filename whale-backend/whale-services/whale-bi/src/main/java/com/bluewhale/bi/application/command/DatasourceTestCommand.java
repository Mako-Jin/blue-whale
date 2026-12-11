package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 未保存数据源的试连命令（密码必填，字段名与前端契约一致）。
 *
 * @author BlueWhale
 */
@Data
public class DatasourceTestCommand {

    /** 数据源类型：MYSQL（M0 唯一支持） */
    @Pattern(regexp = "^[A-Za-z]{2,32}$", message = "数据源类型取值非法")
    private String type;

    /** SQL 方言：MYSQL（M0 唯一支持） */
    @Pattern(regexp = "^[A-Za-z]{2,32}$", message = "SQL 方言取值非法")
    private String dialect;

    /** 主机（必须在白名单内） */
    @NotBlank(message = "主机不能为空")
    @Size(max = 128, message = "主机最多 128 个字符")
    private String host;

    /** 端口 */
    @NotNull(message = "端口不能为空")
    @Min(value = 1, message = "端口取值 1-65535")
    @Max(value = 65535, message = "端口取值 1-65535")
    private Integer port;

    /** 库名 */
    @NotBlank(message = "库名不能为空")
    @Size(max = 64, message = "库名最多 64 个字符")
    private String databaseName;

    /** 只读账号 */
    @NotBlank(message = "用户名不能为空")
    @Size(max = 64, message = "用户名最多 64 个字符")
    private String username;

    /** 密码（试连必填） */
    @NotBlank(message = "试连必须提供密码")
    @Size(max = 256, message = "密码最多 256 个字符")
    private String password;
}
