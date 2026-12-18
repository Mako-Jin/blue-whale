package com.bluewhale.auth.interfaces.dto.response;

import lombok.Data;

import java.io.Serializable;

/**
 * 数据策略快照响应（ABAC-M1，内网下发给业务服务）。
 *
 * @author BlueWhale
 */
@Data
public class AbacPolicySnapshotResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    private String policyCode;
    private String resourcePattern;
    private String action;
    private String subjectType;
    private String subjectValue;
    private String effect;
    private String conditionJson;
    private Integer priority;
}
