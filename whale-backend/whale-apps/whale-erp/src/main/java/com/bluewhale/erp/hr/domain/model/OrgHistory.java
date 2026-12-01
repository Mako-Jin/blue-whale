package com.bluewhale.erp.hr.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 组织历史版本（组织变更快照）。
 *
 * <p>只追加不改写：组织新增、编辑、启用、停用时各写入一条快照，
 * 用于追溯组织字段在某一时点的取值。</p>
 *
 * @author BlueWhale
 */
@Data
public class OrgHistory {

    /** 主键 */
    private Long id;

    /** 组织编码 */
    private String orgCode;

    /** 变更类型：CREATE / UPDATE / ENABLE / DISABLE */
    private String changeType;

    /** 组织名称快照 */
    private String name;

    /** 上级组织编码快照 */
    private String parentCode;

    /** 负责人快照 */
    private String manager;

    /** 状态快照 */
    private String status;

    /** 备注快照 */
    private String remark;

    /** 变更时间 */
    private LocalDateTime changedAt;

    /**
     * 由组织快照构建历史记录。
     *
     * @param org        组织
     * @param changeType 变更类型
     * @param changedAt  变更时间
     * @return 历史记录
     */
    public static OrgHistory snapshot(OrgUnit org, String changeType, LocalDateTime changedAt) {
        OrgHistory history = new OrgHistory();
        history.setOrgCode(org.getCode());
        history.setChangeType(changeType);
        history.setName(org.getName());
        history.setParentCode(org.getParentCode());
        history.setManager(org.getManager());
        history.setStatus(org.getStatus());
        history.setRemark(org.getRemark());
        history.setChangedAt(changedAt);
        return history;
    }
}
