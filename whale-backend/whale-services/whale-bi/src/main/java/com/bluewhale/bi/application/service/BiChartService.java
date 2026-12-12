package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.command.ChartSaveCommand;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.ChartView;
import com.bluewhale.common.core.result.PageResult;

/**
 * BI 图表用例端口。
 *
 * @author BlueWhale
 */
public interface BiChartService {

    /**
     * 分页查询图表。
     *
     * @param current 页码
     * @param size 每页条数
     * @param keyword 关键字（编码或名称）
     * @param datasetId 数据集过滤
     * @return 分页结果
     */
    PageResult<ChartView> page(int current, int size, String keyword, Long datasetId);

    /**
     * 图表详情。
     *
     * @param id 主键
     * @return 图表视图
     */
    ChartView detail(Long id);

    /**
     * 新建图表。
     *
     * @param command 保存命令
     * @return 新建的图表
     */
    ChartView create(ChartSaveCommand command);

    /**
     * 编辑图表。
     *
     * @param id 主键
     * @param command 保存命令
     * @return 更新后的图表
     */
    ChartView update(Long id, ChartSaveCommand command);

    /**
     * 删除图表。
     *
     * @param id 主键
     */
    void delete(Long id);

    /**
     * 按图表配置取数（强制租户隔离 + 当前登录用户的行级范围）。
     *
     * @param id 图表主键
     * @return 图表数据
     */
    ChartDataView previewData(Long id);

    /**
     * 按图表配置取数（强制租户隔离 + 指定用户的行级范围）。
     *
     * <p>导出与订阅没有请求线程，必须显式传发起人；传 {@code null} 时行级范围数据集
     * 按失败关闭拒绝，不会退化成「不过滤」。</p>
     *
     * @param id 图表主键
     * @param userId 取数身份（可空）
     * @return 图表数据
     */
    ChartDataView previewData(Long id, Long userId);
}
