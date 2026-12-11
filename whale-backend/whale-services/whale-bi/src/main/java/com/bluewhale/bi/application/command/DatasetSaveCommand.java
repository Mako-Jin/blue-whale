package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 数据集新增 / 编辑命令（字段名与前端契约一致）。
 *
 * <p>M0 不开放取数模式与范围列：取数模式固定 {@code DIRECT}，范围固定
 * {@code TENANT}/{@code ALL}，由服务端兜底写入。</p>
 *
 * @author BlueWhale
 */
@Data
public class DatasetSaveCommand {

    /** 数据集编码：小写字母开头，可含数字与下划线 */
    @NotBlank(message = "数据集编码不能为空")
    @Pattern(regexp = "^[a-z][a-z0-9_]{1,63}$", message = "数据集编码须小写字母开头，长度 2-64")
    private String code;

    /** 数据集名称 */
    @NotBlank(message = "数据集名称不能为空")
    @Size(max = 128, message = "数据集名称最多 128 个字符")
    private String name;

    /** 所属数据源 */
    @NotNull(message = "数据源不能为空")
    private Long datasourceId;

    /** 数据集 SQL（单条 SELECT） */
    @NotBlank(message = "数据集 SQL 不能为空")
    @Size(max = 20000, message = "数据集 SQL 最多 20000 个字符")
    private String sqlText;

    /** 租户列（默认 tenant_id） */
    @Pattern(regexp = "^[A-Za-z_][A-Za-z0-9_]{0,63}$", message = "租户列必须是合法标识符")
    private String tenantColumn;

    /** 范围类型：TENANT / ALL（M0 仅这两种） */
    @Pattern(regexp = "^(TENANT|ALL)$", message = "范围类型取值为 TENANT 或 ALL")
    private String scopeType;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;
}
