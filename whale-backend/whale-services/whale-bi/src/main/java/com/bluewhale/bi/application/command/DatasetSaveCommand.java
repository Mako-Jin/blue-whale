package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 数据集新增 / 编辑命令（字段名与前端契约一致）。
 *
 * <p>取数模式 {@code DIRECT}（运行时直连业务库）与 {@code EXTRACT}（M5：按水位抽到自有
 * 宽表）都可选；范围支持 {@code TENANT}/{@code ALL}/{@code SELF}/{@code DEPT}/{@code CUSTOM}，
 * 归一化与范围列校验由 {@code BiScopeRules} 统一兜底。抽取模式可同时给出增量水位字段，
 * 留空则按全量覆盖处理。</p>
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

    /** 取数模式：DIRECT / EXTRACT（留空按 DIRECT 处理） */
    @Pattern(regexp = "^(DIRECT|EXTRACT)$", message = "取数模式取值为 DIRECT 或 EXTRACT")
    private String sourceMode;

    /** 增量水位字段（仅 EXTRACT 生效；留空表示全量覆盖） */
    @Pattern(regexp = "^[A-Za-z_][A-Za-z0-9_]{0,63}$", message = "水位字段必须是合法标识符")
    private String watermarkField;

    /** 数据集 SQL（单条 SELECT） */
    @NotBlank(message = "数据集 SQL 不能为空")
    @Size(max = 20000, message = "数据集 SQL 最多 20000 个字符")
    private String sqlText;

    /** 租户列（默认 tenant_id） */
    @Pattern(regexp = "^[A-Za-z_][A-Za-z0-9_]{0,63}$", message = "租户列必须是合法标识符")
    private String tenantColumn;

    /** 范围类型：TENANT / ALL / SELF / DEPT / CUSTOM */
    @Pattern(regexp = "^(TENANT|ALL|SELF|DEPT|CUSTOM)$",
            message = "范围类型取值为 TENANT、ALL、SELF、DEPT 或 CUSTOM")
    private String scopeType;

    /** 范围列（SELF 填用户列，DEPT 填部门列，CUSTOM 填映射值所在列；TENANT/ALL 忽略） */
    @Pattern(regexp = "^$|^[A-Za-z_][A-Za-z0-9_]{0,63}$", message = "范围列必须是合法标识符")
    private String scopeColumn;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;
}
