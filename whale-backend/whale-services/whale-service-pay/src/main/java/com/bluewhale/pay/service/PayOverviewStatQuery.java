package com.bluewhale.pay.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 度支殿概览的统计口径（T5.3）。
 *
 * <p><b>为什么单独开一个端口，而不是让 provider 直接拿 mapper：</b>
 * provider 关心的是"这殿今天怎么样"，而"待支付算不算积压、退款率怎么算、
 * 失败流水从哪张表取"是会计口径。口径散在 provider 里，下一个支付报表页就会
 * 用另一套算法，然后"总控说今日收款 12 万，报表说 11.8 万"永远说不清。</p>
 *
 * <p><b>租户显式传参。</b>聚合总控时线程上下文挂的是"调用者"身份，
 * 靠 {@code TenantContext} 取租户等于把别人的数算进这一屏；显式传参让这种漏数
 * 在编译期就写不出来。实现里仍会走一遍行级租户插件（同值，不会放大范围）。</p>
 *
 * @author BlueWhale
 */
public interface PayOverviewStatQuery {

    /**
     * 单一币种的金额小计
     *
     * <p><b>为什么不给"总金额"：</b>{@code amount} 是原币金额，跨币种相加得到的
     * 是一个不存在的数（1000 CNY + 1000 USD ≠ 2000）。合计口径要么给币种列表，
     * 要么由展示层挑一个币种，绝不在这里混算。</p>
     *
     * @param currency 币种（{@code pay_order.currency}，非空；历史数据为 CNY）
     * @param orders   笔数（同一币种内）
     * @param amount   该币种的金额小计
     */
    record CurrencyAmount(String currency, long orders, BigDecimal amount) {
    }

    /**
     * 按天 + 币种聚合的收款额
     *
     * @param day      日期
     * @param currency 币种
     * @param amount   当日该币种的收款金额
     */
    record DayAmount(LocalDate day, String currency, BigDecimal amount) {
    }

    /**
     * 按渠道 + 币种聚合的收款额
     *
     * @param channel  渠道编码（历史数据为空时按 UNKNOWN 归并）
     * @param currency 币种
     * @param orders   笔数
     * @param amount   该渠道该币种的金额
     */
    record ChannelAmount(String channel, String currency, long orders, BigDecimal amount) {
    }

    /**
     * 待支付统计（笔数与金额无关，天然不需要币种分组）
     *
     * @param pending 当前待支付笔数
     * @param stale   其中超过阈值仍未支付的笔数
     */
    record PendingStat(long pending, long stale) {
    }

    /**
     * 时间窗内的收款，按币种分组（{@code status IN (PAID, REFUNDED)} 且 {@code pay_time} 落在窗内）
     *
     * @param tenantId 租户 ID
     * @param from     起始时刻（含）
     * @param to       截止时刻（不含）
     * @return 每个币种一行，金额降序；参数缺失时返回空列表
     */
    List<CurrencyAmount> paidBetween(Long tenantId, LocalDateTime from, LocalDateTime to);

    /**
     * 时间窗内新建的支付单笔数（{@code create_time} 落在窗内，不看状态）
     *
     * @param tenantId 租户 ID
     * @param from     起始时刻（含）
     * @param to       截止时刻（不含）
     * @return 建单笔数
     */
    long createdBetween(Long tenantId, LocalDateTime from, LocalDateTime to);

    /**
     * 当前待支付与超时未支付笔数
     *
     * @param tenantId    租户 ID
     * @param staleBefore 早于该时刻仍未支付视为可疑（渠道回调可能丢失）
     * @return 待支付统计；参数缺失时返回零值
     */
    PendingStat pending(Long tenantId, LocalDateTime staleBefore);

    /**
     * 时间窗内因超时被自动关单的笔数。
     *
     * @param tenantId 租户 ID
     * @param from     起始时刻（含）
     * @param to       截止时刻（不含）
     * @return 自动关单笔数；租户缺失时为 0
     */
    long timedOutClosedBetween(Long tenantId, LocalDateTime from, LocalDateTime to);

    /**
     * 时间窗内成功退款金额，按币种分组（按流水，不按支付单累计值）
     *
     * @param tenantId 租户 ID
     * @param from     起始时刻（含）
     * @param to       截止时刻（不含）
     * @return 每个币种一行；无数据时为空列表
     */
    List<CurrencyAmount> refundBetween(Long tenantId, LocalDateTime from, LocalDateTime to);

    /**
     * 时间窗内支付失败流水笔数
     *
     * @param tenantId 租户 ID
     * @param from     起始时刻（含）
     * @param to       截止时刻（不含）
     * @return 失败笔数
     */
    long failedPaymentsBetween(Long tenantId, LocalDateTime from, LocalDateTime to);

    /**
     * 按天 + 币种聚合的收款额
     *
     * @param tenantId 租户 ID
     * @param from     起始时刻（含）
     * @param to       截止时刻（不含）
     * @return 有数据的日期与币种各一行（缺的日期不补，由调用方补 0）
     */
    List<DayAmount> paidByDay(Long tenantId, LocalDateTime from, LocalDateTime to);

    /**
     * 按渠道 + 币种聚合的收款额
     *
     * @param tenantId 租户 ID
     * @param from     起始时刻（含）
     * @param to       截止时刻（不含）
     * @return 每个渠道每个币种一行，按金额降序
     */
    List<ChannelAmount> paidByChannel(Long tenantId, LocalDateTime from, LocalDateTime to);

    /**
     * 未处置的对账差异数（{@code OPEN} 与 {@code SUSPENDED} 都算未处置）。
     *
     * @param tenantId 租户 ID
     * @return 未处置差异数；租户缺失时为 0
     */
    long openDiffCount(Long tenantId);

    /**
     * 未处置的金额/币种不一致差异数（概览红色告警口径）。
     *
     * @param tenantId 租户 ID
     * @return 未处置金额差异数；租户缺失时为 0
     */
    long openAmountMismatchCount(Long tenantId);
}
