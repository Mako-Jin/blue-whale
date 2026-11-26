package com.bluewhale.pay.mapper.stat;

import lombok.Data;

import java.math.BigDecimal;

/**
 * 按币种聚合的流水金额（退款等只追加流水场景）。
 *
 * <p>流水表同时记录支付与退款，也可能出现非本币流水；聚合必须带币种分组，
 * 否则 {@code SUM(amount)} 会把不同币种的金额加成一个不存在的数。</p>
 *
 * @author BlueWhale
 */
@Data
public class PayCurrencyAmountPo {

    /** 币种 */
    private String currency;

    /** 笔数 */
    private Long orders;

    /** 该币种的金额小计 */
    private BigDecimal amount;
}
