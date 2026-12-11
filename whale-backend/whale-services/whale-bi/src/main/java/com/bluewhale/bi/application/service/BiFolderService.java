package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.FolderSaveCommand;
import com.bluewhale.bi.application.view.FolderView;

import java.util.List;

/**
 * 目录树用例端口。
 *
 * @author BlueWhale
 */
public interface BiFolderService {

    /**
     * 查询全部目录（平铺，按父节点与排序号排序）。
     *
     * @return 目录列表
     */
    List<FolderView> list();

    /**
     * 新建目录。
     *
     * @param command 保存命令
     * @return 新建的目录
     */
    FolderView create(FolderSaveCommand command);

    /**
     * 编辑目录（改名校验、移动防环、乐观锁）。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的目录
     */
    FolderView update(Long id, FolderSaveCommand command);

    /**
     * 删除目录（子目录与大屏引用保护）。
     *
     * @param id 主键
     */
    void delete(Long id);
}
