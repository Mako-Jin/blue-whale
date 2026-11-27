package com.bluewhale.pay.overview;

import com.bluewhale.overview.OverviewContext;
import com.bluewhale.overview.OverviewProvider;
import com.bluewhale.overview.model.OverviewAlertLevel;
import com.bluewhale.overview.model.OverviewFormat;
import com.bluewhale.overview.model.OverviewSnapshot;
import com.bluewhale.overview.model.OverviewTone;
import com.bluewhale.overview.support.Overviews;
import com.bluewhale.pay.monitor.PayArchiveMonitor;
import com.bluewhale.pay.service.PayOverviewStatQuery;
import com.bluewhale.pay.service.PayOverviewStatQuery.ChannelAmount;
import com.bluewhale.pay.service.PayOverviewStatQuery.CurrencyAmount;
import com.bluewhale.pay.service.PayOverviewStatQuery.DayAmount;
import com.bluewhale.pay.service.PayOverviewStatQuery.PendingStat;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 度支殿（支付结算）概览 provider（S5 / T5.3）。
 *
 * <p><b>这一屏回答的问题：</b>今天收进来多少钱、成交几笔、有多少单卡在待支付、
 * 退了多少。四个数都按"钱"的口径取，不按"单据状态"取——状态是过程，
 * 收款与退款才是结果。</p>
 *
 * <p><b>为什么"今日收款"按 {@code pay_time} 而不是 {@code create_time}：</b>
 * 今天建的单可能三天后才付款，钱是后到账的；按建单时间算，今天的收款额会随
 * "昨天建的单今天付了"而凭空少一块。反之趋势图也必须是同一口径，否则 KPI 与图上
 * 今天的柱子永远对不上。</p>
 *
 * <p><b>退款不冲减收款：</b>收款是既成事实，退款是另一笔动作。把两者相减会让
 * "今日收款"在退款发生时变小，看起来像"今天没收到钱"，而实际是"收到了又退回去"。
 * 所以退款单列一张 KPI。</p>
 *
 * <p><b>多币种不混算：</b>{@code pay_order.amount} 是原币金额，1000 CNY + 1000 USD
 * 得不到任何有意义的数。所有金额口径都按币种分组返回（见 {@link CurrencyAmount}），
 * 牌面与两张图统一只取"展示币种"，其余币种按币种码在口径说明里交代——
 * 既不会把外币加进本币，也不会让外币悄悄消失（明细在支付单管理页按币种可查）。</p>
 *
 * @author BlueWhale
 */
@Component
public class PayOverviewProvider implements OverviewProvider {

    /** 服务一级前缀（与网关 /pay/** 路由一致） */
    private static final String SERVICE = "pay";

    /** 城内节点 key（度支殿），与 city-layout.json 对齐 */
    private static final String NODE_KEY = "duzhi-hall";

    /** 概览权限码：与 2D 支付单管理页同一码，不为 3D 单独发一套授权 */
    private static final String PERMISSION = "sys:pay:list";

    /** 屏风页（支付单管理）路径：与 2D 后台同路径 */
    private static final String ORDER_PAGE_PATH = "/pay/v1/order/page";

    /** 趋势天数（含今天） */
    private static final int TREND_DAYS = 7;

    /** 今日支付失败告警阈值：超过它多半是渠道或配置出了问题 */
    private static final long FAILED_ALERT_COUNT = 5L;

    /** 超时未支付告警阈值：到这个量级就不是"用户在犹豫"，而是回调丢了 */
    private static final long STALE_PENDING_ALERT = 10L;

    /** 待支付单"超时"判定：超过它仍未支付，按回调丢失排查 */
    private static final Duration STALE_AFTER = Duration.ofHours(24);

    /** 归档断流告警阈值（天）：日常是每天 3 点跑一轮，两天没成功就不是"今天晚了" */
    private static final long ARCHIVE_STALE_ALERT_DAYS = 2L;

    /** 热表积压告警阈值（行）：到这个量级单轮归档已经追不上，得调大批次或加频次 */
    private static final long ARCHIVE_BACKLOG_ALERT = 50_000L;

    /** 横轴标签：月-日 */
    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("MM-dd", Locale.CHINA);

    /** 渠道缺失时的展示名 */
    private static final String UNKNOWN_CHANNEL = "未知渠道";

    /** 牌面默认币种：与 {@code pay_order.currency} 默认值一致，前端金额符号也按它固定为 ¥ */
    private static final String DEFAULT_CURRENCY = "CNY";

    /** 统计口径 */
    private final PayOverviewStatQuery statQuery;

    /** 归档可观测性：断流天数与热表积压都取内存快照，概览轮询不额外查库 */
    private final PayArchiveMonitor archiveMonitor;

    /**
     * 构造 provider
     *
     * @param statQuery      统计口径
     * @param archiveMonitor 归档可观测性（内存快照，无 DB 开销）
     */
    public PayOverviewProvider(PayOverviewStatQuery statQuery, PayArchiveMonitor archiveMonitor) {
        this.statQuery = statQuery;
        this.archiveMonitor = archiveMonitor;
    }

    @Override
    public String service() {
        return SERVICE;
    }

    @Override
    public String nodeKey() {
        return NODE_KEY;
    }

    @Override
    public String title() {
        return "度支殿";
    }

    @Override
    public String subtitle() {
        return "支付结算";
    }

    @Override
    public String permissionCode() {
        return PERMISSION;
    }

    @Override
    public OverviewSnapshot build(OverviewContext context) {
        Long tenantId = context == null ? null : context.tenantId();
        LocalDate today = LocalDate.now();
        LocalDateTime dayStart = today.atStartOfDay();
        LocalDateTime dayEnd = today.plusDays(1L).atStartOfDay();
        LocalDateTime now = LocalDateTime.now();

        /* 口径实现返回空列表时按"没有发生"处理：概览是常驻轮询，不能因为一次空返回
           把整座殿标成"没数"——"今天没有收款"与"取不到数"是两件事。 */
        List<CurrencyAmount> paid = rowsOrEmpty(statQuery.paidBetween(tenantId, dayStart, dayEnd));
        List<CurrencyAmount> refunds = rowsOrEmpty(statQuery.refundBetween(tenantId, dayStart, dayEnd));
        /* 牌面只能显示一种币种：先定币种，再让所有金额与图表都只取这一种，
           绝不让 KPI 是 CNY 而折线图是"CNY + USD 混加"。 */
        String currency = displayCurrency(paid, refunds);
        BigDecimal paidAmount = amountOf(paid, currency);
        long paidOrders = totalOrders(paid);
        long createdToday = statQuery.createdBetween(tenantId, dayStart, dayEnd);
        PendingStat pending = pendingOrZero(statQuery.pending(tenantId, now.minus(STALE_AFTER)));
        long autoClosed = statQuery.timedOutClosedBetween(tenantId, dayStart, dayEnd);
        BigDecimal refund = amountOf(refunds, currency);
        long failed = statQuery.failedPaymentsBetween(tenantId, dayStart, dayEnd);
        long openDiff = tenantId == null ? 0L : statQuery.openDiffCount(tenantId);
        long amountDiff = tenantId == null ? 0L : statQuery.openAmountMismatchCount(tenantId);
        List<DayAmount> trend = statQuery.paidByDay(tenantId,
                today.minusDays(TREND_DAYS - 1L).atStartOfDay(), dayEnd);
        List<ChannelAmount> channels = channelsOf(statQuery.paidByChannel(tenantId, dayStart, dayEnd), currency);
        Map<LocalDate, BigDecimal> byDay = indexByDay(trend, currency);

        Overviews.Builder builder = Overviews.builder(SERVICE, NODE_KEY, title())
                .subtitle(subtitle() + " · " + DAY_LABEL.format(today))
                .kpi(Overviews.money("paid", "今日收款", paidAmount, OverviewTone.GOOD, "已到账 · " + currency))
                .kpi(Overviews.count("paidOrders", "今日成交", paidOrders, OverviewTone.FLAT,
                        "今日建单 " + createdToday))
                .kpi(Overviews.count("pending", "待支付", pending.pending(),
                        pending.stale() > 0 ? OverviewTone.WARN : OverviewTone.FLAT,
                        pendingHint(pending, autoClosed)))
                .kpi(Overviews.money("refund", "今日退款", refund,
                        refund.signum() > 0 ? OverviewTone.WARN : OverviewTone.FLAT, "成功退款 · " + currency))
                .kpi(Overviews.count("reconcileDiff", "对账差异", openDiff,
                        openDiff > 0 ? OverviewTone.WARN : OverviewTone.FLAT, "待处置"))
                .chart(Overviews.chart("paid-trend", "近 " + TREND_DAYS + " 日收款",
                        "line", OverviewFormat.MONEY, labels(today),
                        Overviews.series("收款", seriesOf(byDay, today))))
                .chart(Overviews.chart("channel-mix", "今日渠道构成", "bar", OverviewFormat.MONEY,
                        channelLabels(channels),
                        Overviews.series("金额", channelValues(channels))))
                .note("scope", "口径：收款按支付时间（PAID/REFUNDED 的实际到账额）、退款按成功退款流水、"
                        + "待支付含超时未支付、对账差异含挂起未处置，均限本租户");
        String otherCurrencies = otherCurrencies(paid, refunds, currency);
        if (otherCurrencies != null) {
            builder.note("multi-currency", "多币种：牌面只统计 " + currency + "，另有 " + otherCurrencies
                    + " 未计入（本屏不换算汇率，明细见支付单管理）");
        }
        if (tenantId == null) {
            /* 没租户上下文时四个数都会是 0——不写清楚，看的人会以为今天真的没生意。 */
            builder.note("tenant-missing", "未识别租户上下文，仅展示空口径（请从网关携带租户头访问）");
        }
        if (context != null && context.hasPermission(PERMISSION)) {
            builder.link(Overviews.link("pay-orders", "支付单管理", ORDER_PAGE_PATH, PERMISSION));
        }
        appendAlerts(builder, failed, pending, openDiff, amountDiff);
        appendArchiveAlerts(builder);
        return builder.build();
    }

    /**
     * 空列表兜底
     *
     * @param rows 口径返回值，可空
     * @return 非空列表
     */
    private List<CurrencyAmount> rowsOrEmpty(List<CurrencyAmount> rows) {
        return rows == null ? List.of() : rows;
    }

    /**
     * 牌面展示币种
     *
     * <p>只有一种币种时就是它（绝大多数租户的实际情形，牌面与改造前完全一致）；
     * 多币种时优先 CNY（前端金额符号固定为 ¥），没有 CNY 就取金额最大的那种，
     * 其余币种由 {@link #otherCurrencies} 交给口径说明交代。</p>
     *
     * @param paid    收款分币种小计
     * @param refunds 退款分币种小计
     * @return 展示币种
     */
    private String displayCurrency(List<CurrencyAmount> paid, List<CurrencyAmount> refunds) {
        Map<String, BigDecimal> amounts = new LinkedHashMap<>();
        mergeAmounts(amounts, paid);
        mergeAmounts(amounts, refunds);
        if (amounts.isEmpty()) {
            return DEFAULT_CURRENCY;
        }
        if (amounts.size() == 1 || amounts.containsKey(DEFAULT_CURRENCY)) {
            return amounts.containsKey(DEFAULT_CURRENCY) ? DEFAULT_CURRENCY : amounts.keySet().iterator().next();
        }
        String pick = DEFAULT_CURRENCY;
        BigDecimal max = null;
        for (Map.Entry<String, BigDecimal> entry : amounts.entrySet()) {
            if (max == null || entry.getValue().compareTo(max) > 0) {
                pick = entry.getKey();
                max = entry.getValue();
            }
        }
        return pick;
    }

    /**
     * 把分币种小计并入金额索引（同币种累加）
     *
     * @param target 目标索引
     * @param rows   分币种小计
     */
    private void mergeAmounts(Map<String, BigDecimal> target, List<CurrencyAmount> rows) {
        for (CurrencyAmount row : rows) {
            target.merge(row.currency(), row.amount(), BigDecimal::add);
        }
    }

    /**
     * 取指定币种的金额小计
     *
     * @param rows     分币种小计
     * @param currency 展示币种
     * @return 该币种金额；没有该币种时为 0
     */
    private BigDecimal amountOf(List<CurrencyAmount> rows, String currency) {
        BigDecimal sum = BigDecimal.ZERO;
        for (CurrencyAmount row : rows) {
            if (currency.equals(row.currency())) {
                sum = sum.add(row.amount());
            }
        }
        return sum;
    }

    /**
     * 成交笔数（笔数与币种无关，可以跨币种相加；金额不行）
     *
     * @param rows 分币种小计
     * @return 总笔数
     */
    private long totalOrders(List<CurrencyAmount> rows) {
        long total = 0L;
        for (CurrencyAmount row : rows) {
            total += row.orders();
        }
        return total;
    }

    /**
     * 非展示币种清单
     *
     * <p>返回纯币种码（如 {@code USD/EUR}），中文全部留在调用处的词条模板里：
     * 概览文案要走 i18n 词条包，拼进辅助方法的中文门禁扫不到，也就翻不出去。</p>
     *
     * @param paid     收款分币种小计
     * @param refunds  退款分币种小计
     * @param currency 展示币种
     * @return 形如 {@code USD/EUR} 的清单；只有一种币种时返回 {@code null}
     */
    private String otherCurrencies(List<CurrencyAmount> paid, List<CurrencyAmount> refunds, String currency) {
        Set<String> others = new LinkedHashSet<>();
        for (CurrencyAmount row : paid) {
            collectOther(others, row, currency);
        }
        for (CurrencyAmount row : refunds) {
            collectOther(others, row, currency);
        }
        return others.isEmpty() ? null : String.join("/", others);
    }

    /**
     * 收集非展示币种
     *
     * @param target   目标集合
     * @param row      分币种小计
     * @param currency 展示币种
     */
    private void collectOther(Set<String> target, CurrencyAmount row, String currency) {
        if (!currency.equals(row.currency())) {
            target.add(row.currency());
        }
    }

    /**
     * 待支付统计兜底
     *
     * @param pending 口径返回值，可空
     * @return 非空统计
     */
    private PendingStat pendingOrZero(PendingStat pending) {
        return pending == null ? new PendingStat(0L, 0L) : pending;
    }

    /**
     * 待支付 KPI 的副标：超时数与今日自动关单数分开说
     *
     * @param pending    待支付统计
     * @param autoClosed 今日超时自动关单数
     * @return 副标文案
     */
    private String pendingHint(PendingStat pending, long autoClosed) {
        StringBuilder hint = new StringBuilder(
                pending.stale() > 0 ? "其中超时 " + pending.stale() : "笔");
        if (autoClosed > 0) {
            hint.append(" · 今日自动关单 ").append(autoClosed);
        }
        return hint.toString();
    }

    /**
     * 把按天 + 币种聚合折成"日期 → 展示币种金额"
     *
     * <p>只留展示币种：把 USD 的当日金额加到 CNY 的那一天上，折线图的点
     * 就成了一个不存在的数。</p>
     *
     * @param rows     聚合行
     * @param currency 展示币种
     * @return 日期索引；入参为空时返回空表
     */
    private Map<LocalDate, BigDecimal> indexByDay(List<DayAmount> rows, String currency) {
        Map<LocalDate, BigDecimal> byDay = new HashMap<>();
        if (rows == null) {
            return byDay;
        }
        for (DayAmount row : rows) {
            if (row.day() != null && row.amount() != null && currency.equals(row.currency())) {
                byDay.merge(row.day(), row.amount(), BigDecimal::add);
            }
        }
        return byDay;
    }

    /**
     * 渠道聚合里只留展示币种
     *
     * @param rows     渠道 + 币种聚合
     * @param currency 展示币种
     * @return 该币种的渠道行；入参为空时返回空列表
     */
    private List<ChannelAmount> channelsOf(List<ChannelAmount> rows, String currency) {
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        List<ChannelAmount> kept = new ArrayList<>(rows.size());
        for (ChannelAmount row : rows) {
            if (currency.equals(row.currency())) {
                kept.add(row);
            }
        }
        return kept;
    }

    /**
     * 趋势图横轴（含今天共 7 天）
     *
     * @param today 今天
     * @return 标签列表，从最早到今天
     */
    private List<String> labels(LocalDate today) {
        List<String> labels = new ArrayList<>(TREND_DAYS);
        for (int i = TREND_DAYS - 1; i >= 0; i--) {
            labels.add(DAY_LABEL.format(today.minusDays(i)));
        }
        return labels;
    }

    /**
     * 趋势图数值（缺数据的日期补 0，且顺序与横轴一致）
     *
     * @param byDay 日期索引
     * @param today 今天
     * @return 每天一个金额
     */
    private Number[] seriesOf(Map<LocalDate, BigDecimal> byDay, LocalDate today) {
        Number[] values = new Number[TREND_DAYS];
        for (int i = 0; i < TREND_DAYS; i++) {
            values[i] = byDay.getOrDefault(today.minusDays(TREND_DAYS - 1L - i), BigDecimal.ZERO);
        }
        return values;
    }

    /**
     * 渠道图横轴
     *
     * @param channels 渠道聚合
     * @return 渠道展示名；今日无收款时给一个占位类目（空类目图会画成一条白线）
     */
    private List<String> channelLabels(List<ChannelAmount> channels) {
        if (channels == null || channels.isEmpty()) {
            return List.of("今日无收款");
        }
        List<String> labels = new ArrayList<>(channels.size());
        for (ChannelAmount channel : channels) {
            labels.add(displayChannel(channel.channel()));
        }
        return labels;
    }

    /**
     * 渠道图数值
     *
     * @param channels 渠道聚合
     * @return 每个渠道的金额；今日无收款时给一个 0
     */
    private Number[] channelValues(List<ChannelAmount> channels) {
        if (channels == null || channels.isEmpty()) {
            return new Number[]{BigDecimal.ZERO};
        }
        Number[] values = new Number[channels.size()];
        for (int i = 0; i < channels.size(); i++) {
            BigDecimal amount = channels.get(i).amount();
            values[i] = amount == null ? BigDecimal.ZERO : amount;
        }
        return values;
    }

    /**
     * 渠道编码转展示名
     *
     * @param channel 渠道编码
     * @return 展示名
     */
    private String displayChannel(String channel) {
        if (channel == null || channel.isBlank() || "UNKNOWN".equals(channel)) {
            return UNKNOWN_CHANNEL;
        }
        return channel;
    }

    /**
     * 追加告警：失败先判、超时补一刀、对账差异再补一刀
     *
     * <p>三条可以同时存在：失败笔数是"渠道坏了"，超时未支付是"回调丢了"，
     * 对账差异是"账对不上"；处置动作各不相同，不能合并成一条。</p>
     *
     * @param builder    组装器
     * @param failed     今日支付失败笔数
     * @param pending    待支付统计
     * @param openDiff   未处置对账差异数
     * @param amountDiff 未处置金额/币种差异数
     */
    private void appendAlerts(Overviews.Builder builder, long failed, PendingStat pending,
                              long openDiff, long amountDiff) {
        if (failed >= FAILED_ALERT_COUNT) {
            builder.alert(OverviewAlertLevel.CRITICAL,
                    "pay-failed-today", "今日支付失败 " + failed + " 笔，请查渠道与失败流水", Math.toIntExact(failed));
        }
        if (pending.stale() >= STALE_PENDING_ALERT) {
            builder.alert(OverviewAlertLevel.WARNING,
                    "pending-timeout", pending.stale() + " 笔支付单超过 24 小时未支付，回调可能丢失",
                    Math.toIntExact(pending.stale()));
        }
        if (amountDiff > 0) {
            builder.alert(OverviewAlertLevel.CRITICAL,
                    "reconcile-amount-mismatch", "存在 " + amountDiff + " 笔对账金额不一致，禁止自动补偿，请人工核实",
                    Math.toIntExact(amountDiff));
        }
        if (openDiff > 0) {
            builder.alert(OverviewAlertLevel.WARNING,
                    "reconcile-open", "存在 " + openDiff + " 笔对账差异待处理", Math.toIntExact(openDiff));
        }
    }

    /**
     * 追加归档告警：断流与积压各一条，根因不同可并存
     *
     * <p>两条都是「钱没事、账本要出事」的信号：断流说明归档作业没跑成（数据都还在，
     * 只是热表越来越胖），积压说明单轮追不上（再拖下去查询延迟会先出问题）。
     * 数据一行没丢，所以是 WARNING 而不是 CRITICAL——但也不能不报，这类问题在
     * 监控缺席时的表现是彻底无声。</p>
     *
     * @param builder 组装器
     */
    private void appendArchiveAlerts(Overviews.Builder builder) {
        long stale = archiveMonitor.staleDays();
        if (stale >= ARCHIVE_STALE_ALERT_DAYS) {
            builder.alert(OverviewAlertLevel.WARNING,
                    "archive-stale", "归档作业 " + stale + " 天未成功，支付流水未归档", Math.toIntExact(stale));
        }
        long backlog = archiveMonitor.hotBacklogTotal();
        if (backlog >= ARCHIVE_BACKLOG_ALERT) {
            builder.alert(OverviewAlertLevel.WARNING,
                    "archive-backlog", "热表有 " + backlog + " 行已过保留期未归档，归档任务可能没跑完",
                    (int) Math.min(Integer.MAX_VALUE, backlog));
        }
    }
}
