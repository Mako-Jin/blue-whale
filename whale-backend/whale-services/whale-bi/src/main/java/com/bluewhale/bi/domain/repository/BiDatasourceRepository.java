package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiDatasource;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * 数据源仓储端口。
 *
 * @author BlueWhale
 */
public interface BiDatasourceRepository {

    /**
     * 分页查询数据源。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param status 状态过滤（可空）
     * @param current 页码（从 1 开始）
     * @param size 每页条数
     * @return 当前页数据源
     */
    List<BiDatasource> page(String keyword, Integer status, int current, int size);

    /**
     * 统计符合条件的数据源数量。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param status 状态过滤（可空）
     * @return 总条数
     */
    long count(String keyword, Integer status);

    /**
     * 统计全部数据源数量。
     *
     * @return 总条数
     */
    long countAll();

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 数据源
     */
    Optional<BiDatasource> findById(Long id);

    /**
     * 按编码查询。
     *
     * @param code 数据源编码
     * @return 数据源
     */
    Optional<BiDatasource> findByCode(String code);

    /**
     * 按主键批量查询（用于列表回填数据源编码/名称）。
     *
     * @param ids 主键集合
     * @return 数据源列表
     */
    List<BiDatasource> listByIds(Collection<Long> ids);

    /**
     * 新增并回填主键。
     *
     * @param datasource 数据源
     */
    void insert(BiDatasource datasource);

    /**
     * 更新数据源。
     *
     * @param datasource 数据源
     */
    void update(BiDatasource datasource);

    /**
     * 逻辑删除。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
