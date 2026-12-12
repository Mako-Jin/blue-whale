package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * CUSTOM 范围映射新增 / 编辑命令。
 *
 * <p>编辑时 {@code datasetId} 忽略（以路径上的映射主键为准），避免把映射「搬」到别的数据集。</p>
 *
 * @author BlueWhale
 */
@Data
public class ScopeMemberSaveCommand {

    /** 数据集 ID（新增必填；编辑忽略） */
    private Long datasetId;

    /** 主体类型：USER 用户 / DEPT 部门 */
    @NotBlank(message = "主体类型不能为空")
    @Pattern(regexp = "(?i)^\\s*(USER|DEPT)\\s*$", message = "主体类型取值为 USER 或 DEPT")
    private String subjectType;

    /** 主体 ID（用户 ID 或部门 ID） */
    @NotNull(message = "主体ID不能为空")
    private Long subjectId;

    /** 允许访问的范围列取值 */
    @NotBlank(message = "范围值不能为空")
    @Size(max = 128, message = "范围值最多 128 个字符")
    private String scopeValue;

    /** 说明 */
    @Size(max = 255, message = "说明最多 255 个字符")
    private String remark;
}
