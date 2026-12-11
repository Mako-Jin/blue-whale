package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiDashboardVersion;

import java.util.List;
import java.util.Optional;

/**
 * 大屏发布版本仓储端口。
 *
 * @author BlueWhale
 */
public interface BiDashboardVersionRepository {

    /**
     * 查询某大屏的全部版本（版本号倒序）。
     *
     * @param dashboardId 大屏主键
     * @return 版本列表
     */
    List<BiDashboardVersion> listByDashboardId(Long dashboardId);

    /**
     * 查询某大屏的指定版本。
     *
     * @param dashboardId 大屏主键
     * @param versionNo 版本号
     * @return 版本
     */
    Optional<BiDashboardVersion> findByDashboardIdAndVersionNo(Long dashboardId, int versionNo);

    /**
     * 查询某大屏的最新版本。
     *
     * @param dashboardId 大屏主键
     * @return 最新版本
     */
    Optional<BiDashboardVersion> findLatest(Long dashboardId);

    /**
     * 新增并回填主键。
     *
     * @param version 版本
     */
    void insert(BiDashboardVersion version);
}
