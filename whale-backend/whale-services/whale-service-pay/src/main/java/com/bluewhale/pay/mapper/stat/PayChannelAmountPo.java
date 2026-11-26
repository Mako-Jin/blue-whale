package com.bluewhale.pay.mapper.stat;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 按渠道 + 币种聚合的收款额。
 *
 * <p>渠道与币种一起分组：同一渠道可能同时收多种币，只按渠道分组会把
 * 原币金额混加成一个不存在的合计数。</p>
 *
 * @author BlueWhale
 */
@Data
public class PayChannelAmountPo {

    /** 渠道编码；历史数据可能为空，由调用方兜底成 UNKNOWN */
    private String channel;

    /** 币种 */
    private String currency;

    /** 收款笔数 */
    private Long orders;

    /** 该渠道该币种的收款金额 */
    private BigDecimal amount;
}
