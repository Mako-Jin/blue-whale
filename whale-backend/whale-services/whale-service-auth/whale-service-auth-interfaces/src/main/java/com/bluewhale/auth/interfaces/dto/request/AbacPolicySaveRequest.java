package com.bluewhale.auth.interfaces.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 数据策略保存请求（ABAC-M1）。
 *
 * <p>策略编码新建必填、全局唯一、更新不可变；{@code resourcePattern} 支持 {@code data:crm:customer}、
 * {@code data:crm:*} 等模式；{@code subjectType} ∈ {USER, ROLE, DEPT, ALL}；{@code effect} ∈ {ALLOW, DENY}。</p>
 *
 * @author BlueWhale
 */
@Data
public class AbacPolicySaveRequest {

    /** 策略编码（新建必填，更新不可变） */
    @Size(max = 64, message = "{validation.auth.abac.policy-code-size}")
    private String policyCode;

    /** 策略名称 */
    @NotBlank(message = "{validation.auth.abac.policy-name-required}")
    @Size(max = 128, message = "{validation.auth.abac.policy-name-size}")
    private String policyName;

    /** 数据资源模式（data:crm:customer / data:crm:*） */
    @NotBlank(message = "{validation.auth.abac.resource-pattern-required}")
    @Size(max = 191, message = "{validation.auth.abac.resource-pattern-size}")
    private String resourcePattern;

    /** 动作（READ / UPDATE / EXPORT / DELETE / *） */
    @NotBlank(message = "{validation.auth.abac.action-required}")
    @Size(max = 32, message = "{validation.auth.abac.action-size}")
    private String action;

    /** 主体类型（USER / ROLE / DEPT / ALL） */
    @NotBlank(message = "{validation.auth.abac.subject-type-required}")
    @Pattern(regexp = "USER|ROLE|DEPT|ALL", message = "{validation.auth.abac.subject-type-pattern}")
    private String subjectType;

    /** 主体值（用户 ID / 角色编码 / 部门 ID / *） */
    @NotBlank(message = "{validation.auth.abac.subject-value-required}")
    @Size(max = 128, message = "{validation.auth.abac.subject-value-size}")
    private String subjectValue;

    /** 效果（ALLOW / DENY） */
    @NotBlank(message = "{validation.auth.abac.effect-required}")
    @Pattern(regexp = "ALLOW|DENY", message = "{validation.auth.abac.effect-pattern}")
    private String effect;

    /** 附加条件 JSON（M2/M3 使用，可空） */
    @Size(max = 2048, message = "{validation.auth.abac.condition-size}")
    private String conditionJson;

    /** 优先级（可空默认 100，数字小者优先） */
    @Min(value = 0, message = "{validation.auth.abac.priority-min}")
    private Integer priority;

    /** 状态：1 启用 / 0 停用（可空，新建默认启用） */
    @Min(value = 0, message = "{validation.auth.common.status-range}")
    @Max(value = 1, message = "{validation.auth.common.status-range}")
    private Integer status;

    /** 描述（可空） */
    @Size(max = 255, message = "{validation.auth.common.description-size}")
    private String description;
}
