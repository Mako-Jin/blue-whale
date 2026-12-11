package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiDatasetField;

import java.util.List;

/**
 * 数据集字段仓储端口。
 *
 * @author BlueWhale
 */
public interface BiDatasetFieldRepository {

    /**
     * 查询数据集字段（按排序号升序）。
     *
     * @param datasetId 数据集主键
     * @return 字段列表
     */
    List<BiDatasetField> listByDatasetId(Long datasetId);

    /**
     * 全量替换数据集字段（先逻辑删除旧字段，再写入新字段）。
     *
     * @param datasetId 数据集主键
     * @param fields 新字段列表（{@code datasetId} 由实现方写入）
     */
    void replace(Long datasetId, List<BiDatasetField> fields);
}
