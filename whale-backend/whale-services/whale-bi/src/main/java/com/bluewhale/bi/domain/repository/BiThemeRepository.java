package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiTheme;

import java.util.List;
import java.util.Optional;

/**
 * 主题仓储端口。
 *
 * @author BlueWhale
 */
public interface BiThemeRepository {

    /**
     * 分页查询主题。
     *
     * @param keyword 关键字（编码或名称，可空）
     * @param status 状态过滤（可空）
     * @param current 页码
     * @param size 每页条数
     * @return 主题列表
     */
    List<BiTheme> page(String keyword, Integer status, int current, int size);

    /**
     * 统计主题数量。
     *
     * @param keyword 关键字
     * @param status 状态过滤
     * @return 总条数
     */
    long count(String keyword, Integer status);

    /**
     * 按主键查询。
     *
     * @param id 主键
     * @return 主题
     */
    Optional<BiTheme> findById(Long id);

    /**
     * 按编码查询。
     *
     * @param code 主题编码
     * @return 主题
     */
    Optional<BiTheme> findByCode(String code);

    /**
     * 查询启用主题（下拉选项）。
     *
     * @return 主题列表
     */
    List<BiTheme> listEnabled();

    /**
     * 新建主题。
     *
     * @param theme 主题
     */
    void insert(BiTheme theme);

    /**
     * 更新主题（行版本乐观锁）。
     *
     * @param theme 主题
     * @return 是否更新成功
     */
    boolean update(BiTheme theme);

    /**
     * 逻辑删除主题。
     *
     * @param id 主键
     */
    void deleteById(Long id);

    /**
     * 清除其他主题的默认标记（保留指定主题）。
     *
     * @param keepId 保留的主题主键（可空表示全部清除）
     */
    void clearDefault(Long keepId);
}
