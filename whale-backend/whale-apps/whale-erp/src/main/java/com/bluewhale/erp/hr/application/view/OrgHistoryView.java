package com.bluewhale.erp.hr.application.view;

import com.bluewhale.erp.hr.domain.model.OrgHistory;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 组织历史版本视图。
 *
 * @author BlueWhale
 */
@Data
public class OrgHistoryView {

    /** 主键 */
    private Long id;

    /** 组织编码 */
    private String orgCode;

    /** 变更类型 */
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
     * 由领域对象构建视图。
     *
     * @param history 历史记录
     * @return 视图
     */
    public static OrgHistoryView of(OrgHistory history) {
        OrgHistoryView view = new OrgHistoryView();
        view.setId(history.getId());
        view.setOrgCode(history.getOrgCode());
        view.setChangeType(history.getChangeType());
        view.setName(history.getName());
        view.setParentCode(history.getParentCode());
        view.setManager(history.getManager());
        view.setStatus(history.getStatus());
        view.setRemark(history.getRemark());
        view.setChangedAt(history.getChangedAt());
        return view;
    }
}
