package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiOpenApp;

import java.util.List;
import java.util.Optional;

/**
 * 开放 API 应用仓储端口。
 *
 * @author BlueWhale
 */
public interface BiOpenAppRepository {

    /**
     * 分页查询开放应用。
     *
     * @param keyword 关键字（AppKey / 应用名称）
     * @param status 状态过滤
     * @param current 页码
     * @param size 每页条数
     * @return 应用列表
     */
    List<BiOpenApp> page(String keyword, Integer status, int current, int size);

    /**
     * 统计开放应用数量。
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
     * @return 应用
     */
    Optional<BiOpenApp> findById(Long id);

    /**
     * 按 AppKey 查询（开放 API 无登录态，AppKey 全局唯一）。
     *
     * @param appKey AppKey
     * @return 应用
     */
    Optional<BiOpenApp> findByAppKey(String appKey);

    /**
     * 新建应用。
     *
     * @param app 应用
     */
    void insert(BiOpenApp app);

    /**
     * 更新应用（行版本乐观锁）。
     *
     * @param app 应用
     * @return 是否更新成功
     */
    boolean update(BiOpenApp app);

    /**
     * 逻辑删除应用。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
