package com.bluewhale.bi.application.service;

import com.bluewhale.bi.application.view.QueryLogSummaryView;
import com.bluewhale.bi.application.view.QueryLogView;
import com.bluewhale.common.core.result.PageResult;

import java.util.List;

/**
 * 查询审计查询端口。
 *
 * @author BlueWhale
 */
public interface BiQueryLogService {

    /**
     * 分页查询审计日志。
     *
     * @param current 页码
     * @param size 每页条数
     * @param channel 渠道过滤（可空）
     * @param blocked 是否只看被拦截（可空）
     * @param datasetId 数据集过滤（可空）
     * @param keyword 关键字（分享编码/IP，可空）
     * @return 分页结果
     */
    PageResult<QueryLogView> page(int current, int size, String channel, Boolean blocked,
                                  Long datasetId, String keyword);

    /**
     * 慢查询榜。
     *
     * @param limit 返回条数
     * @return 审计日志
     */
    List<QueryLogView> slowest(int limit);

    /**
     * 按渠道汇总。
     *
     * @param hours 统计窗口（小时，默认 24）
     * @return 汇总视图
     */
    QueryLogSummaryView summary(int hours);
}
