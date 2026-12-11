package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.DatasetSaveCommand;
import com.bluewhale.bi.application.command.DatasetValidateCommand;
import com.bluewhale.bi.application.view.DatasetValidateView;
import com.bluewhale.bi.application.view.DatasetView;
import com.bluewhale.bi.application.view.PreviewView;
import com.bluewhale.common.core.result.PageResult;

/**
 * BI 数据集用例：分页、详情、增删改、SQL 校验、字段发现与前 50 行预览。
 *
 * @author BlueWhale
 */
public interface BiDatasetService {

    /**
     * 分页查询数据集。
     *
     * @param current 页码（从 1 开始）
     * @param size 每页条数
     * @param keyword 关键字（编码或名称，可空）
     * @param datasourceId 数据源过滤（可空）
     * @return 分页结果
     */
    PageResult<DatasetView> page(int current, int size, String keyword, Long datasourceId);

    /**
     * 数据集详情。
     *
     * @param id 主键
     * @return 数据集视图
     */
    DatasetView detail(Long id);

    /**
     * 新建数据集：校验 SQL、发现字段、校验租户列后落库。
     *
     * @param command 保存命令
     * @return 新建的数据集视图
     */
    DatasetView create(DatasetSaveCommand command);

    /**
     * 编辑数据集：重新校验 SQL 并整体刷新字段。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的数据集视图
     */
    DatasetView update(Long id, DatasetSaveCommand command);

    /**
     * 删除数据集。
     *
     * @param id 主键
     */
    void delete(Long id);

    /**
     * 校验 SQL 并返回字段发现结果（不落库）。
     *
     * @param command 校验命令
     * @return 校验结果
     */
    DatasetValidateView validate(DatasetValidateCommand command);

    /**
     * 重新发现字段并覆盖保存。
     *
     * @param id 数据集主键
     * @return 字段发现结果
     */
    DatasetValidateView refreshFields(Long id);

    /**
     * 预览数据集前 50 行（强制租户条件）。
     *
     * @param id 数据集主键
     * @return 预览结果
     */
    PreviewView preview(Long id);

    /**
     * 统计当前租户可见的数据集数量。
     *
     * @return 数量
     */
    long count();
}
