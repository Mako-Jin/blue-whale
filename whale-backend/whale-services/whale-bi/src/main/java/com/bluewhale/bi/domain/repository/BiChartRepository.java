package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiChart;

import java.util.List;
import java.util.Optional;

/**
 * 图表仓储端口。
 *
 * @author BlueWhale
 */
public interface BiChartRepository {

    /**
     * 分页查询图表。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param datasetId 数据集过滤（可空）
     * @param current 页码（从 1 开始）
     * @param size 每页条数
     * @return 当前页图表
     */
    List<BiChart> page(String keyword, Long datasetId, int current, int size);

    /**
     * 统计符合条件的图表数量。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param datasetId 数据集过滤（可空）
     * @return 总条数
     */
    long count(String keyword, Long datasetId);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 图表
     */
    Optional<BiChart> findById(Long id);

    /**
     * 按编码查询。
     *
     * @param code 图表编码
     * @return 图表
     */
    Optional<BiChart> findByCode(String code);

    /**
     * 是否存在引用该数据集的图表。
     *
     * @param datasetId 数据集主键
     * @return 存在返回 {@code true}
     */
    boolean existsByDatasetId(Long datasetId);

    /**
     * 新增并回填主键。
     *
     * @param chart 图表
     */
    void insert(BiChart chart);

    /**
     * 更新图表。
     *
     * @param chart 图表
     */
    void update(BiChart chart);

    /**
     * 逻辑删除。
     *
     * @param id 主键
     */
    void deleteById(Long id);
}
