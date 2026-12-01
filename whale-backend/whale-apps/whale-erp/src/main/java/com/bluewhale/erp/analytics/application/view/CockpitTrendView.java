package com.bluewhale.erp.analytics.application.view;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 驾驶舱月度趋势视图。
 *
 * @author BlueWhale
 */
@Data
public class CockpitTrendView {

    /** 统计期间 yyyy-MM */
    private String period;

    /** 已发货收入 */
    private BigDecimal revenueAmount;

    /** 出库成本 */
    private BigDecimal costAmount;

    /** 利润（收入 − 成本） */
    private BigDecimal profitAmount;

    /** 订单数 */
    private Integer orderCount;
}
