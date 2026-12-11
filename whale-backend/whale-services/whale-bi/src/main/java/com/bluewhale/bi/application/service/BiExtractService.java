package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.ExtractTaskSaveCommand;
import com.bluewhale.bi.application.view.ExtractCheckView;
import com.bluewhale.bi.application.view.ExtractRunView;
import com.bluewhale.bi.application.view.ExtractTaskView;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.common.core.result.PageResult;

import java.util.List;

/**
 * 抽取任务用例：把 EXTRACT 数据集按水位同步到自有宽表，并提供运行与对账。
 *
 * @author BlueWhale
 */
public interface BiExtractService {

    /**
     * 分页查询抽取任务。
     *
     * @param current 页码
     * @param size 每页条数
     * @param datasetId 数据集过滤（可空）
     * @param status 状态过滤（可空）
     * @return 分页结果
     */
    PageResult<ExtractTaskView> page(int current, int size, Long datasetId, Integer status);

    /**
     * 任务详情。
     *
     * @param id 主键
     * @return 任务视图
     */
    ExtractTaskView detail(Long id);

    /**
     * 新建抽取任务。
     *
     * @param command 保存命令
     * @return 新建的任务
     */
    ExtractTaskView create(ExtractTaskSaveCommand command);

    /**
     * 编辑抽取任务（切换水位字段或批量后自动重建宽表并重置水位）。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的任务
     */
    ExtractTaskView update(Long id, ExtractTaskSaveCommand command);

    /**
     * 删除抽取任务并清理宽表。
     *
     * @param id 主键
     */
    void delete(Long id);

    /**
     * 手动运行一次抽取。
     *
     * @param id 主键
     * @return 运行明细
     */
    ExtractRunView run(Long id);

    /**
     * 查询最近运行明细。
     *
     * @param id 主键
     * @param limit 条数上限
     * @return 运行明细
     */
    List<ExtractRunView> runs(Long id, int limit);

    /**
     * 执行一次对账（源库 vs 宽表，按当前水位口径）。
     *
     * @param id 主键
     * @return 对账结果
     */
    ExtractCheckView check(Long id);

    /**
     * 查询最近对账记录。
     *
     * @param id 主键
     * @param limit 条数上限
     * @return 对账记录
     */
    List<ExtractCheckView> checks(Long id, int limit);

    /**
     * 调度触发运行（租户上下文已由调度线程绑定）。
     *
     * @param id 主键
     * @return 运行明细
     */
    ExtractRunView runForSchedule(Long id);

    /**
     * 数据集保存后同步抽取任务与宽表（EXTRACT 模式调用）。
     *
     * @param dataset 数据集（已落库）
     * @param fields 字段
     * @param watermarkField 增量水位字段（可空，空表示全量）
     */
    void syncForDataset(BiDataset dataset, List<BiDatasetField> fields, String watermarkField);

    /**
     * 字段刷新后同步宽表结构（沿用任务现有模式与水位字段）。
     *
     * @param dataset 数据集
     * @param fields 最新字段
     */
    void refreshForDataset(BiDataset dataset, List<BiDatasetField> fields);

    /**
     * 数据集删除时级联清理任务与宽表。
     *
     * @param datasetId 数据集主键
     */
    void removeForDataset(Long datasetId);
}
