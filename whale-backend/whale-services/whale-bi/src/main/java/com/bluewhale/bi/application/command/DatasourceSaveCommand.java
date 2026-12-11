package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 数据源新增 / 编辑命令（字段名与前端契约一致）。
 *
 * <p>只接收 host / port / databaseName 等片段，<b>不接受</b>完整 JDBC URL：URL 一律由
 * 服务端按白名单拼装，避免 {@code allowLoadLocalInfile} 这类驱动参数注入。</p>
 *
 * <p>{@code password} 在编辑时留空表示保留原密码。</p>
 *
 * @author BlueWhale
 */
@Data
public class DatasourceSaveCommand {

    /** 数据源编码：小写字母开头，可含数字与下划线 */
    @NotBlank(message = "数据源编码不能为空")
    @Pattern(regexp = "^[a-z][a-z0-9_]{1,63}$", message = "数据源编码须小写字母开头，长度 2-64")
    private String code;

    /** 数据源名称 */
    @NotBlank(message = "数据源名称不能为空")
    @Size(max = 128, message = "数据源名称最多 128 个字符")
    private String name;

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

    /** 密码：新建必填，编辑留空表示保留原密码 */
    @Size(max = 256, message = "密码最多 256 个字符")
    private String password;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;
}
