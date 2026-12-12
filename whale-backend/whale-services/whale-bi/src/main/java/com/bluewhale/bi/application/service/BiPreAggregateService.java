package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.PreAggregateSaveCommand;
import com.bluewhale.bi.application.view.PreAggregateView;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.ChartFilter;
import com.bluewhale.bi.domain.model.ChartSlot;
import com.bluewhale.bi.domain.preagg.BiAggregateSource;
import com.bluewhale.common.core.result.PageResult;

import java.util.List;
import java.util.Optional;

/**
 * 预聚合用例：定义维护、刷新与「图表查询能否命中汇总表」的判定。
 *
 * @author BlueWhale
 */
public interface BiPreAggregateService {

    /**
     * 分页查询。
     *
     * @param current 页码
     * @param size 每页条数
     * @param datasetId 数据集过滤（可空）
     * @param status 状态过滤（可空）
     * @return 分页结果
     */
    PageResult<PreAggregateView> page(int current, int size, Long datasetId, Integer status);

    /**
     * 详情。
     *
     * @param id 主键
     * @return 视图
     */
    PreAggregateView detail(Long id);

    /**
     * 新建。
     *
     * @param command 保存命令
     * @return 新建结果
     */
    PreAggregateView create(PreAggregateSaveCommand command);

    /**
     * 编辑。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的视图
     */
    PreAggregateView update(Long id, PreAggregateSaveCommand command);

    /**
     * 删除（同时删除汇总表）。
     *
     * @param id 主键
     */
    void delete(Long id);

    /**
     * 手动刷新一次。
     *
     * @param id 主键
     * @return 刷新后的视图
     */
    PreAggregateView refresh(Long id);

    /**
     * 调度触发刷新（已由调度线程绑定租户）。
     *
     * @param id 主键
     * @return 写入行数
     */
    long refreshForSchedule(Long id);

    /**
     * 命中判定：本次图表查询能否改读汇总表。
     *
     * <p>行级范围数据集恒不命中：汇总表按维度组合聚合，范围列通常不在维度内，
     * 改读汇总表会让范围谓词无处可落（或落到不存在的列上）。</p>
     *
     * @param dataset 数据集
     * @param slot 图表槽位
     * @param filters 过滤条件（可空）
     * @return 命中结果
     */
    Optional<BiAggregateSource> match(BiDataset dataset, ChartSlot slot, List<ChartFilter> filters);

    /**
     * 数据集删除或取值变化时清理预聚合（删汇总表 + 删定义）。
     *
     * @param datasetId 数据集主键
     */
    void removeForDataset(Long datasetId);
}
