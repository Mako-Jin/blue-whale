package com.bluewhale.erp.hr.domain.repository;

import com.bluewhale.erp.hr.domain.model.OrgHistory;

import java.util.List;

/**
 * 组织历史版本仓储。
 *
 * @author BlueWhale
 */
public interface HrOrgHistoryRepository {

    /**
     * 追加一条组织变更快照。
     *
     * @param history 历史记录
     */
    void append(OrgHistory history);

    /**
     * 查询指定组织的历史版本（按变更时间倒序）。
     *
     * @param orgCode 组织编码
     * @return 历史记录
     */
    List<OrgHistory> listByOrg(String orgCode);
}
