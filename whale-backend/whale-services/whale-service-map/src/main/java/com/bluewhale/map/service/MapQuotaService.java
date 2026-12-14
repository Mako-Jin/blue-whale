package com.bluewhale.map.service;

import com.bluewhale.map.vo.ProviderHealthVO;

/**
 * 供应商配额服务。
 *
 * <p>准入判定按<b>月度</b>执行（平台级共享额度）；日表只用于趋势统计。</p>
 *
 * @author BlueWhale
 */
public interface MapQuotaService {

    /**
     * 尝试占用一次调用配额
     *
     * @param provider 供应商名
     * @return 允许调用返回 {@code true}，超配额返回 {@code false}
     */
    boolean tryAcquire(String provider);

    /**
     * 查询某供应商的今日与本月用量
     *
     * @param provider 供应商名
     * @return 健康视图（仅填充用量相关字段）
     */
    ProviderHealthVO quotaOf(String provider);

    /**
     * 本月全局用量与上限合计
     *
     * @return 月度汇总
     */
    MonthlyQuota monthlyQuota();

    /**
     * 月度配额汇总。
     *
     * @param used      本月已用次数
     * @param limit     本月上限合计（不含不限项；0 表示全部不限）
     * @param providers 参与统计的供应商数
     */
    record MonthlyQuota(long used, long limit, int providers) {
    }
}
