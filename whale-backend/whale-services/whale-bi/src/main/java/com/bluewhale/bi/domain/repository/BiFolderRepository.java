package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiFolder;

import java.util.List;
import java.util.Optional;

/**
 * 目录树仓储端口。
 *
 * @author BlueWhale
 */
public interface BiFolderRepository {

    /**
     * 查询租户下全部目录（按父节点与排序号排序）。
     *
     * @return 目录列表
     */
    List<BiFolder> listAll();

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 目录
     */
    Optional<BiFolder> findById(Long id);

    /**
     * 按编码查询。
     *
     * @param code 目录编码
     * @return 目录
     */
    Optional<BiFolder> findByCode(String code);

    /**
     * 新建目录。
     *
     * @param folder 目录
     */
    void insert(BiFolder folder);

    /**
     * 更新目录（行版本乐观锁）。
     *
     * @param folder 目录
     * @return 是否更新成功
     */
    boolean update(BiFolder folder);

    /**
     * 逻辑删除目录。
     *
     * @param id 主键
     */
    void deleteById(Long id);

    /**
     * 统计直接子目录数量。
     *
     * @param parentId 父目录主键
     * @return 子目录数量
     */
    long countChildren(Long parentId);
}
