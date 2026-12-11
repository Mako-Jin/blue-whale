package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.ThemeSaveCommand;
import com.bluewhale.bi.application.view.ThemeView;
import com.bluewhale.common.core.result.PageResult;

import java.util.List;

/**
 * 主题用例端口。
 *
 * @author BlueWhale
 */
public interface BiThemeService {

    /**
     * 分页查询主题。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（编码或名称）
     * @param status 状态过滤
     * @return 分页结果
     */
    PageResult<ThemeView> page(int current, int size, String keyword, Integer status);

    /**
     * 启用主题选项（下拉用，默认主题排最前）。
     *
     * @return 主题列表
     */
    List<ThemeView> options();

    /**
     * 主题详情。
     *
     * @param id 主键
     * @return 主题
     */
    ThemeView detail(Long id);

    /**
     * 新建主题。
     *
     * @param command 保存命令
     * @return 新建的主题
     */
    ThemeView create(ThemeSaveCommand command);

    /**
     * 编辑主题（乐观锁）。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的主题
     */
    ThemeView update(Long id, ThemeSaveCommand command);

    /**
     * 删除主题（引用保护 + 默认主题保护）。
     *
     * @param id 主键
     */
    void delete(Long id);
}
