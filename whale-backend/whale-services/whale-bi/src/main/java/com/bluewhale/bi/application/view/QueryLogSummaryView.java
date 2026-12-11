package com.bluewhale.bi.application.view;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 查询审计汇总视图（最近 N 小时，按渠道拆分）。
 *
 * @author BlueWhale
 */
@Data
public class QueryLogSummaryView {

    /** 统计窗口（小时） */
    private int hours;

    /** 总请求数 */
    private long total;

    /** 被拦截数 */
    private long blocked;

    /** 平均耗时（毫秒） */
    private long avgCostMs;

    /** 分渠道统计 */
    private List<ChannelStat> channels = new ArrayList<>();

    /**
     * 渠道统计项。
     */
    @Data
    public static class ChannelStat {

        /** 渠道 */
        private String channel;

        /** 总请求数 */
        private long total;

        /** 被拦截数 */
        private long blocked;

        /** 平均耗时（毫秒） */
        private long avgCostMs;
    }
}
