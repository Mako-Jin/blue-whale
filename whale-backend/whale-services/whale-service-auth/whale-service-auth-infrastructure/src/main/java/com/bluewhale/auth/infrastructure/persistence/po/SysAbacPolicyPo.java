package com.bluewhale.auth.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 数据策略实体（ABAC-M1：对应 {@code sys_abac_policy}）。
 *
 * @author BlueWhale
 */
@Data
@TableName("sys_abac_policy")
public class SysAbacPolicyPo implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;
    /** 策略编码（全局唯一） */
    private String policyCode;
    /** 策略名称 */
    private String policyName;
    /** 数据资源模式（data:crm:customer / data:crm:*） */
    private String resourcePattern;
    /** 动作（READ / UPDATE / EXPORT / DELETE / *） */
    private String action;
    /** 主体类型（USER / ROLE / DEPT / ALL） */
    private String subjectType;
    /** 主体值（用户 ID / 角色编码 / 部门 ID / *） */
    private String subjectValue;
    /** 效果（ALLOW / DENY） */
    private String effect;
    /** 附加条件 JSON（M2/M3 使用） */
    private String conditionJson;
    /** 优先级（数字小者优先） */
    private Integer priority;
    /** 状态：1 启用 / 0 停用 */
    private Integer status;
    /** 描述 */
    private String description;
    private LocalDateTime createTime;
    private LocalDateTime updateTime;
    private Integer deleted;
}
