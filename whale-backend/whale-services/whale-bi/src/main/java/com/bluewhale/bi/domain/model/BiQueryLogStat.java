package com.bluewhale.bi.domain.model;

import lombok.Data;

/**
 * 查询审计渠道汇总。
 *
 * @author BlueWhale
 */
@Data
public class BiQueryLogStat {

    /** 渠道 */
    private String channel;

    /** 总请求数 */
    private long total;

    /** 被拦截数 */
    private long blocked;

    /** 平均耗时（毫秒） */
    private long avgCostMs;
}
