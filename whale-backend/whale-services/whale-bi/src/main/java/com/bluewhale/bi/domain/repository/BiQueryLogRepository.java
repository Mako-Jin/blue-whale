package com.bluewhale.bi.domain.repository;

import com.bluewhale.bi.domain.model.BiQueryLog;
import com.bluewhale.bi.domain.model.BiQueryLogStat;

import java.util.List;

/**
 * 查询审计仓储端口。
 *
 * @author BlueWhale
 */
public interface BiQueryLogRepository {

    /**
     * 写入审计日志（调用方保证租户上下文已就绪）。
     *
     * @param log 审计日志
     */
    void insert(BiQueryLog log);

    /**
     * 分页查询审计日志。
     *
     * @param channel 渠道过滤（可空）
     * @param blocked 是否只看被拦截（{@code null} 表示全部）
     * @param datasetId 数据集过滤（可空）
     * @param keyword 关键字（分享编码/IP，可空）
     * @param current 页码
     * @param size 每页条数
     * @return 审计日志列表
     */
    List<BiQueryLog> page(String channel, Boolean blocked, Long datasetId, String keyword, int current, int size);

    /**
     * 统计审计日志数量。
     *
     * @param channel 渠道过滤（可空）
     * @param blocked 是否只看被拦截（可空）
     * @param datasetId 数据集过滤（可空）
     * @param keyword 关键字（可空）
     * @return 总条数
     */
    long count(String channel, Boolean blocked, Long datasetId, String keyword);

    /**
     * 慢查询榜（按耗时倒序）。
     *
     * @param limit 返回条数
     * @return 审计日志列表
     */
    List<BiQueryLog> slowest(int limit);

    /**
     * 按渠道汇总（总数 / 被拦截数 / 平均耗时）。
     *
     * @param sinceHours 统计窗口（小时）
     * @return 渠道汇总
     */
    List<BiQueryLogStat> summary(int sinceHours);
}
