package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiScopeMember;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * 数据集 CUSTOM 范围映射仓储端口。
 *
 * @author BlueWhale
 */
public interface BiScopeMemberRepository {

    /**
     * 查询数据集下的全部映射（维护页用）。
     *
     * @param datasetId 数据集主键
     * @return 映射列表（按主体类型、主体 ID、取值排序）
     */
    List<BiScopeMember> listByDatasetId(Long datasetId);

    /**
     * 按主键查询映射。
     *
     * @param id 主键
     * @return 映射；不存在或已删除为空
     */
    Optional<BiScopeMember> findById(Long id);

    /**
     * 判断映射是否已存在（同一数据集 + 主体 + 取值唯一）。
     *
     * @param datasetId 数据集主键
     * @param subjectType 主体类型
     * @param subjectId 主体 ID
     * @param scopeValue 范围值
     * @return 已存在返回 true
     */
    boolean exists(Long datasetId, String subjectType, Long subjectId, String scopeValue);

    /**
     * 查询主体可见的范围值并集。
     *
     * @param datasetId 数据集主键
     * @param userId 用户 ID
     * @param deptIds 可见部门 ID 集合（可为空）
     * @return 范围值列表（去重，可能为空）
     */
    List<String> listScopeValues(Long datasetId, Long userId, Collection<Long> deptIds);

    /**
     * 新增映射。
     *
     * @param member 映射（{@code id} 由实现方回填）
     */
    void insert(BiScopeMember member);

    /**
     * 更新映射（按主键覆盖主体与取值）。
     *
     * @param member 映射
     */
    void update(BiScopeMember member);

    /**
     * 物理删除映射。
     *
     * @param id 主键
     */
    void deleteById(Long id);

    /**
     * 物理删除数据集下的全部映射（数据集删除时级联清理）。
     *
     * @param datasetId 数据集主键
     */
    void deleteByDatasetId(Long datasetId);
}
