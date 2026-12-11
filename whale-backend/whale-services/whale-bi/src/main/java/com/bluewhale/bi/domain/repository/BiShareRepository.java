package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiShare;

import java.util.List;
import java.util.Optional;

/**
 * 分享配置仓储端口。
 *
 * @author BlueWhale
 */
public interface BiShareRepository {

    /**
     * 分页查询分享配置。
     *
     * @param keyword 关键字（分享编码/大屏编码）
     * @param status 状态过滤
     * @param current 页码
     * @param size 每页条数
     * @return 分享配置列表
     */
    List<BiShare> page(String keyword, Integer status, int current, int size);

    /**
     * 统计分享配置数量。
     *
     * @param keyword 关键字
     * @param status 状态过滤
     * @return 总数
     */
    long count(String keyword, Integer status);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 分享配置
     */
    Optional<BiShare> findById(Long id);

    /**
     * 按分享编码查询（嵌入通道无租户上下文，编码要求全局唯一）。
     *
     * @param shareCode 分享编码
     * @return 分享配置
     */
    Optional<BiShare> findByCode(String shareCode);

    /**
     * 查询某大屏下的分享配置。
     *
     * @param dashboardId 大屏主键
     * @return 分享配置列表
     */
    List<BiShare> listByDashboardId(Long dashboardId);

    /**
     * 新建分享配置。
     *
     * @param share 分享配置
     */
    void insert(BiShare share);

    /**
     * 更新分享配置（行版本乐观锁）。
     *
     * @param share 分享配置
     * @return 是否更新成功
     */
    boolean update(BiShare share);

    /**
     * 逻辑删除分享配置。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
