package com.bluewhale.pay.channel;

import org.springframework.util.StringUtils;

/**
 * 渠道状态查询结果：渠道侧状态码 + 渠道流水号。
 *
 * <p>与 {@link PayChannelResult} 的区别：{@code PayChannelResult} 表达「本次支付/退款动作的结果」
 * （即时成功 / 已受理），本对象表达「渠道侧这笔单当前是什么状态」，状态码与本地
 * {@code PayOrderStatus} 同一取值域（{@code CREATED/PAYING/PAID/CLOSED/...}）。</p>
 *
 * <p>为什么要带流水号：渠道受理但回调丢失时，本地只能靠主动查询收敛为 PAID；若查询只回状态码，
 * 收敛时 {@code channel_trade_no} 就是空的，后续退款/对账都缺少渠道侧对账键。
 * 让查询一并回传流水号，收敛与查询共用同一次渠道调用即可补齐。</p>
 *
 * @param status          渠道侧状态码（与 {@code PayOrderStatus} 同一取值域）
 * @param providerTradeNo 渠道流水号；渠道尚未生成时为空（本记录统一规范为 {@code null}，不留空串）
 * @author BlueWhale
 */
public record PayChannelQueryResult(String status, String providerTradeNo) {

    /**
     * 规范化流水号：空串与纯空白一律视为「无」，避免下游用 {@code hasText} 与字面量比较两种口径。
     */
    public PayChannelQueryResult {
        providerTradeNo = StringUtils.hasText(providerTradeNo) ? providerTradeNo : null;
    }

    /**
     * 兼容构造：只有状态码时视为渠道未回传流水号。
     *
     * @param status 渠道侧状态码
     */
    public PayChannelQueryResult(String status) {
        this(status, null);
    }
}
