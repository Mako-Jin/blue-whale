package com.bluewhale.auth.interfaces.dto.response;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 数据策略响应（ABAC-M1）。
 *
 * @author BlueWhale
 */
@Data
public class AbacPolicyResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    private Long id;
    private String policyCode;
    private String policyName;
    private String resourcePattern;
    private String action;
    private String subjectType;
    private String subjectValue;
    private String effect;
    private String conditionJson;
    private Integer priority;
    private Integer status;
    private String description;
    private LocalDateTime createTime;
    private LocalDateTime updateTime;
}
