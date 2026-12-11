package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiDataset;

import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * 数据集仓储端口。
 *
 * @author BlueWhale
 */
public interface BiDatasetRepository {

    /**
     * 分页查询数据集。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param datasourceId 数据源过滤（可空）
     * @param current 页码（从 1 开始）
     * @param size 每页条数
     * @return 当前页数据集
     */
    List<BiDataset> page(String keyword, Long datasourceId, int current, int size);

    /**
     * 统计符合条件的数据集数量。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param datasourceId 数据源过滤（可空）
     * @return 总条数
     */
    long count(String keyword, Long datasourceId);

    /**
     * 统计全部数据集数量。
     *
     * @return 总条数
     */
    long countAll();

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 数据集
     */
    Optional<BiDataset> findById(Long id);

    /**
     * 按主键批量查询。
     *
     * @param ids 主键集合
     * @return 数据集列表
     */
    List<BiDataset> listByIds(Set<Long> ids);

    /**
     * 按编码查询。
     *
     * @param code 数据集编码
     * @return 数据集
     */
    Optional<BiDataset> findByCode(String code);

    /**
     * 是否存在引用该数据源的数据集。
     *
     * @param datasourceId 数据源主键
     * @return 存在返回 {@code true}
     */
    boolean existsByDatasourceId(Long datasourceId);

    /**
     * 新增并回填主键。
     *
     * @param dataset 数据集
     */
    void insert(BiDataset dataset);

    /**
     * 更新数据集。
     *
     * @param dataset 数据集
     */
    void update(BiDataset dataset);

    /**
     * 逻辑删除。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
