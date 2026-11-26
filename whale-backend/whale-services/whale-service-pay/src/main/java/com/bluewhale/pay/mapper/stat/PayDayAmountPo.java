package com.bluewhale.pay.mapper.stat;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 按天 + 币种聚合的收款额。
 *
 * <p>天和币种是同一个 {@code GROUP BY} 里的两个维度：只按天分组会把不同币种
 * 的金额加到一起，折线图上的点就是不存在的数。</p>
 *
 * @author BlueWhale
 */
@Data
public class PayDayAmountPo {

    /** 日期（{@code DATE(pay_time)} 的输出，仅用于分组标签） */
    private LocalDate day;

    /** 币种 */
    private String currency;

    /** 当日该币种的收款金额 */
    private BigDecimal amount;
}
