package com.bluewhale.pay.service.impl;

import com.bluewhale.pay.mapper.PayOrderMapper;
import com.bluewhale.pay.mapper.PayReconcileDiffMapper;
import com.bluewhale.pay.mapper.PayTransactionMapper;
import com.bluewhale.pay.mapper.stat.PayChannelAmountPo;
import com.bluewhale.pay.mapper.stat.PayCurrencyAmountPo;
import com.bluewhale.pay.mapper.stat.PayDayAmountPo;
import com.bluewhale.pay.mapper.stat.PayPaidStatPo;
import com.bluewhale.pay.mapper.stat.PayPendingStatPo;
import com.bluewhale.pay.service.PayOverviewStatQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * {@link PayOverviewStatQuery} 的 MyBatis 实现。
 *
 * <p>所有查询都显式带 {@code tenant_id}，并且都把时间写成
 * {@code column >= ? AND column < ?}：函数套在条件列上会让索引失效，
 * 7 天窗口在流水表上会从毫秒级变成全表扫。</p>
 *
 * <p>空结果一律折算成 0 而不是 null：概览是给人看的，"今日收款 ¥null"比 0 更像故障。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class PayOverviewStatQueryImpl implements PayOverviewStatQuery {

    /** 渠道缺失时的兜底编码（历史数据允许为空） */
    private static final String UNKNOWN_CHANNEL = "UNKNOWN";

    /** 币种缺失时的兜底编码（非空列，仅防历史脏数据） */
    private static final String UNKNOWN_CURRENCY = "UNKNOWN";

    /** 金额零值 */
    private static final BigDecimal ZERO = BigDecimal.ZERO;

    private final PayOrderMapper payOrderMapper;

    private final PayTransactionMapper payTransactionMapper;

    private final PayReconcileDiffMapper diffMapper;

    @Override
    public List<CurrencyAmount> paidBetween(Long tenantId, LocalDateTime from, LocalDateTime to) {
        if (invalidWindow(tenantId, from, to)) {
            return List.of();
        }
        List<PayPaidStatPo> rows = rowsOrEmpty(payOrderMapper.sumPaidBetween(tenantId, from, to));
        List<CurrencyAmount> result = new ArrayList<>(rows.size());
        for (PayPaidStatPo row : rows) {
            result.add(new CurrencyAmount(currencyOf(row.getCurrency()),
                    valueOf(row.getPaidOrders()), amountOf(row.getPaidAmount())));
        }
        return List.copyOf(result);
    }

    @Override
    public long createdBetween(Long tenantId, LocalDateTime from, LocalDateTime to) {
        if (invalidWindow(tenantId, from, to)) {
            return 0L;
        }
        return payOrderMapper.countCreatedBetween(tenantId, from, to);
    }

    @Override
    public PendingStat pending(Long tenantId, LocalDateTime staleBefore) {
        if (tenantId == null || staleBefore == null) {
            return new PendingStat(0L, 0L);
        }
        PayPendingStatPo row = payOrderMapper.countPending(tenantId, staleBefore);
        if (row == null) {
            return new PendingStat(0L, 0L);
        }
        return new PendingStat(valueOf(row.getPendingOrders()), valueOf(row.getStaleOrders()));
    }

    @Override
    public long timedOutClosedBetween(Long tenantId, LocalDateTime from, LocalDateTime to) {
        if (invalidWindow(tenantId, from, to)) {
            return 0L;
        }
        return payOrderMapper.countTimedOutClosed(tenantId, from, to);
    }

    @Override
    public List<CurrencyAmount> refundBetween(Long tenantId, LocalDateTime from, LocalDateTime to) {
        if (invalidWindow(tenantId, from, to)) {
            return List.of();
        }
        List<PayCurrencyAmountPo> rows = rowsOrEmpty(payTransactionMapper.sumRefundBetween(tenantId, from, to));
        List<CurrencyAmount> result = new ArrayList<>(rows.size());
        for (PayCurrencyAmountPo row : rows) {
            result.add(new CurrencyAmount(currencyOf(row.getCurrency()),
                    valueOf(row.getOrders()), amountOf(row.getAmount())));
        }
        return List.copyOf(result);
    }

    @Override
    public long failedPaymentsBetween(Long tenantId, LocalDateTime from, LocalDateTime to) {
        if (invalidWindow(tenantId, from, to)) {
            return 0L;
        }
        return payTransactionMapper.countFailedPayBetween(tenantId, from, to);
    }

    @Override
    public List<DayAmount> paidByDay(Long tenantId, LocalDateTime from, LocalDateTime to) {
        if (invalidWindow(tenantId, from, to)) {
            return List.of();
        }
        List<PayDayAmountPo> rows = rowsOrEmpty(payOrderMapper.sumPaidByDay(tenantId, from, to));
        List<DayAmount> result = new ArrayList<>(rows.size());
        for (PayDayAmountPo row : rows) {
            if (row.getDay() == null) {
                continue;
            }
            result.add(new DayAmount(row.getDay(), currencyOf(row.getCurrency()), amountOf(row.getAmount())));
        }
        return List.copyOf(result);
    }

    @Override
    public List<ChannelAmount> paidByChannel(Long tenantId, LocalDateTime from, LocalDateTime to) {
        if (invalidWindow(tenantId, from, to)) {
            return List.of();
        }
        List<PayChannelAmountPo> rows = rowsOrEmpty(payOrderMapper.sumPaidByChannel(tenantId, from, to));
        List<ChannelAmount> result = new ArrayList<>(rows.size());
        for (PayChannelAmountPo row : rows) {
            String channel = row.getChannel();
            result.add(new ChannelAmount(channel == null || channel.isBlank() ? UNKNOWN_CHANNEL : channel,
                    currencyOf(row.getCurrency()), valueOf(row.getOrders()), amountOf(row.getAmount())));
        }
        return List.copyOf(result);
    }

    @Override
    public long openDiffCount(Long tenantId) {
        return tenantId == null ? 0L : diffMapper.countOpen(tenantId);
    }

    @Override
    public long openAmountMismatchCount(Long tenantId) {
        return tenantId == null ? 0L : diffMapper.countOpenAmountMismatch(tenantId);
    }

    /**
     * 列表兜底
     *
     * <p>MyBatis 的集合查询正常返回空列表，但 mapper 被 mock、或未来换成自定义
     * 结果处理器时可能给 null；这里兜一层，免得概览整屏因为一次空返回 500。</p>
     *
     * @param rows mapper 返回行
     * @param <T>  行类型
     * @return 非空列表
     */
    private <T> List<T> rowsOrEmpty(List<T> rows) {
        return rows == null ? List.of() : rows;
    }

    /**
     * 时间窗参数是否不可用
     *
     * @param tenantId 租户 ID
     * @param from     起始时刻
     * @param to       截止时刻
     * @return 任一缺失或窗口为空时返回 true
     */
    private boolean invalidWindow(Long tenantId, LocalDateTime from, LocalDateTime to) {
        return tenantId == null || from == null || to == null || !from.isBefore(to);
    }

    /**
     * Long 拆箱兜底
     *
     * @param value 可能为 null 的计数
     * @return 非空计数
     */
    private long valueOf(Long value) {
        return value == null ? 0L : value;
    }

    /**
     * 金额兜底
     *
     * @param value 可能为 null 的金额
     * @return 非空金额
     */
    private BigDecimal amountOf(BigDecimal value) {
        return value == null ? ZERO : value;
    }

    /**
     * 币种兜底
     *
     * <p>{@code pay_order.currency} 与 {@code pay_transaction.currency} 都是非空列
     * （默认 CNY），空值只可能来自历史脏数据或手工导入——归到 UNKNOWN 而不是硬塞 CNY，
     * 免得把一笔来源不明的外币算进本币合计。</p>
     *
     * @param currency 可能为 null 或空白的币种
     * @return 非空币种
     */
    private String currencyOf(String currency) {
        return currency == null || currency.isBlank() ? UNKNOWN_CURRENCY : currency.trim().toUpperCase(Locale.ROOT);
    }
}
