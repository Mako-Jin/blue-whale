package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiDashboard;

import java.util.List;
import java.util.Optional;

/**
 * 大屏仓储端口。
 *
 * @author BlueWhale
 */
public interface BiDashboardRepository {

    /**
     * 分页查询大屏。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param status 状态过滤（1 已发布 / 0 草稿，可空）
     * @param folderId 目录过滤（可空）
     * @param current 页码（从 1 开始）
     * @param size 每页条数
     * @return 当前页大屏
     */
    List<BiDashboard> page(String keyword, Integer status, Long folderId, int current, int size);

    /**
     * 统计符合条件的大屏数量。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param status 状态过滤（可空）
     * @param folderId 目录过滤（可空）
     * @return 总条数
     */
    long count(String keyword, Integer status, Long folderId);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 大屏
     */
    Optional<BiDashboard> findById(Long id);

    /**
     * 按编码查询。
     *
     * @param code 大屏编码
     * @return 大屏
     */
    Optional<BiDashboard> findByCode(String code);

    /**
     * 新增并回填主键与版本号。
     *
     * @param dashboard 大屏
     */
    void insert(BiDashboard dashboard);

    /**
     * 按期望版本号更新（CAS）。
     *
     * @param dashboard 大屏（{@code version} 为读取时的期望值）
     * @return 更新成功返回 {@code true}；版本已被他人推进返回 {@code false}
     */
    boolean update(BiDashboard dashboard);

    /**
     * 逻辑删除。
     *
     * @param id 主键
     */
    void deleteById(Long id);

    /**
     * 统计引用指定主题的大屏数量（删除主题前的引用保护）。
     *
     * @param themeId 主题主键
     * @return 大屏数量
     */
    long countByThemeId(Long themeId);

    /**
     * 统计引用指定目录的大屏数量（删除目录前的引用保护）。
     *
     * @param folderId 目录主键
     * @return 大屏数量
     */
    long countByFolderId(Long folderId);
}
