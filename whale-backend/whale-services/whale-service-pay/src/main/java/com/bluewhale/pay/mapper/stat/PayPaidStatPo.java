package com.bluewhale.pay.mapper.stat;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 时间窗内单一币种的收款统计（按支付时间，按币种分组后每个币种一行）。
 *
 * <p>只统计 {@code status IN ('PAID','REFUNDED')}：待支付与已取消的单不算收款，
 * 已退款单的 {@code amount} 仍是当初收进来的钱——退款额另算，
 * 把两者相减会让"今日收款"随退款变动，而收款是既成事实。</p>
 *
 * <p><b>为什么按币种分组：</b>{@code pay_order.amount} 是原币金额，
 * 跨币种 {@code SUM} 出来的是一个不存在的数（1000 CNY + 1000 USD 不是 2000）。
 * 分组后由展示层挑一个币种上牌面，其余在口径说明里交代。</p>
 *
 * @author BlueWhale
 */
@Data
public class PayPaidStatPo {

    /** 币种（{@code pay_order.currency}，非空列，历史数据为 CNY） */
    private String currency;

    /** 收款笔数 */
    private Long paidOrders;

    /** 该币种的收款金额（同币种求和） */
    private BigDecimal paidAmount;
}
