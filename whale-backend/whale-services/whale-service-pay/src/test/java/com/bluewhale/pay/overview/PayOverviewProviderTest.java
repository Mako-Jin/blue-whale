package com.bluewhale.pay.overview;

import com.bluewhale.overview.OverviewContext;
import com.bluewhale.overview.model.OverviewAlertLevel;
import com.bluewhale.overview.model.OverviewKpi;
import com.bluewhale.overview.model.OverviewSnapshot;
import com.bluewhale.pay.monitor.PayArchiveMonitor;
import com.bluewhale.pay.service.PayOverviewStatQuery;
import com.bluewhale.pay.service.PayOverviewStatQuery.ChannelAmount;
import com.bluewhale.pay.service.PayOverviewStatQuery.CurrencyAmount;
import com.bluewhale.pay.service.PayOverviewStatQuery.DayAmount;
import com.bluewhale.pay.service.PayOverviewStatQuery.PendingStat;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;

/**
 * {@link PayOverviewProvider} 单元测试（T5.3）。
 *
 * <p>钉住五件容易悄悄漂移的事：① KPI 顺序与口径（屏风按位置排版，换序没人报错）；
 * ② 趋势缺日必须补 0；③ 收款与退款各自成列、退款不冲减收款；
 * ④ 今日无收款时渠道图不能给空类目（空类目在屏风上画成一条白线，看着像加载失败）；
 * ⑤ 多币种不混算——牌面与两张图只取一个币种，其余币种必须在口径说明里出现。</p>
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class PayOverviewProviderTest {

    /** 测试租户 */
    private static final long TENANT_ID = 7L;

    @Mock
    private PayOverviewStatQuery statQuery;

    @Mock
    private PayArchiveMonitor archiveMonitor;

    @InjectMocks
    private PayOverviewProvider provider;

    /**
     * 正常形态：四张 KPI（顺序固定）、两张图、一个支付单入口、无告警
     */
    @Test
    @DisplayName("正常：四张 KPI + 两张图 + 支付单入口，无失败无超时不告警")
    void shouldBuildKpisChartsAndLink() {
        stubBaseline(cny(12L, "34560.00"), 20L,
                new PendingStat(3L, 0L), refunds("1200.00"), 0L, List.of(), List.of(
                        new ChannelAmount("ALIPAY", "CNY", 9L, money("24560.00")),
                        new ChannelAmount("WECHAT", "CNY", 3L, money("10000.00"))));

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals("pay", snapshot.service());
        assertEquals("duzhi-hall", snapshot.nodeKey());
        assertEquals(List.of("paid", "paidOrders", "pending", "refund", "reconcileDiff"),
                snapshot.kpis().stream().map(OverviewKpi::key).toList());
        assertEquals(34560d, kpi(snapshot, "paid"));
        assertEquals(12d, kpi(snapshot, "paidOrders"));
        assertEquals(3d, kpi(snapshot, "pending"));
        assertEquals(1200d, kpi(snapshot, "refund"));
        assertEquals(2, snapshot.charts().size());
        assertEquals(1, snapshot.links().size());
        assertEquals("pay-orders", snapshot.links().get(0).key());
        assertEquals("/pay/v1/order/page", snapshot.links().get(0).path());
        assertTrue(snapshot.alerts().isEmpty());
        assertTrue(snapshot.notes().stream().noneMatch(note -> note.contains("多币种")),
                "单币种不该出现多币种说明");
    }

    /**
     * 退款不冲减收款：收款 1000、退款 800 时 KPI 仍是 1000 与 800
     */
    @Test
    @DisplayName("退款单列：收款不因退款变小")
    void shouldNotNetRefundAgainstPaid() {
        stubBaseline(cny(1L, "1000.00"), 1L,
                new PendingStat(0L, 0L), refunds("800.00"), 0L, List.of(), List.of());

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals(1000d, kpi(snapshot, "paid"));
        assertEquals(800d, kpi(snapshot, "refund"));
    }

    /**
     * 趋势序列：近 7 天、缺日补 0、今天在最后一位
     */
    @Test
    @DisplayName("趋势：近 7 天序列缺日补 0，今天在最后一位")
    void shouldZeroFillMissingDays() {
        LocalDate today = LocalDate.now();
        stubBaseline(emptyPaid(), 0L, new PendingStat(0L, 0L),
                List.of(), 0L,
                List.of(new DayAmount(today, "CNY", money("88.00")),
                        new DayAmount(today.minusDays(6), "CNY", money("12.00"))),
                List.of());

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        List<Double> values = snapshot.charts().get(0).series().get(0).values();
        assertEquals(7, values.size());
        assertEquals(List.of(12d, 0d, 0d, 0d, 0d, 0d, 88d), values);
    }

    /**
     * 今日无收款：渠道图给一个 0 值占位类目，而不是空类目
     */
    @Test
    @DisplayName("今日无收款：渠道图保留一个占位类目")
    void shouldKeepPlaceholderWhenNoChannel() {
        stubBaseline(emptyPaid(), 0L, new PendingStat(0L, 0L),
                List.of(), 0L, List.of(), List.of());

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals(List.of("今日无收款"), snapshot.charts().get(1).categories());
        assertEquals(List.of(0d), snapshot.charts().get(1).series().get(0).values());
    }

    /**
     * 多币种：牌面只取 CNY，外币不进 KPI、不进图表，但必须在口径说明里出现
     */
    @Test
    @DisplayName("多币种：牌面与图表只统计 CNY，外币在口径说明里交代")
    void shouldNotMixCurrencies() {
        LocalDate today = LocalDate.now();
        stubBaseline(List.of(new CurrencyAmount("CNY", 2L, money("1000.00")),
                        new CurrencyAmount("USD", 1L, money("1000.00"))), 3L,
                new PendingStat(0L, 0L),
                List.of(new CurrencyAmount("USD", 1L, money("200.00"))), 0L,
                List.of(new DayAmount(today, "CNY", money("1000.00")),
                        new DayAmount(today, "USD", money("1000.00"))),
                List.of(new ChannelAmount("ALIPAY", "CNY", 2L, money("1000.00")),
                        new ChannelAmount("ALIPAY", "USD", 1L, money("1000.00"))));

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals(1000d, kpi(snapshot, "paid"), "跨币种相加会把 1000+1000 当成 2000");
        assertEquals(3d, kpi(snapshot, "paidOrders"), "笔数与币种无关，可以相加");
        assertEquals(0d, kpi(snapshot, "refund"), "USD 退款不能出现在 CNY 牌面上");
        assertEquals(List.of(0d, 0d, 0d, 0d, 0d, 0d, 1000d),
                snapshot.charts().get(0).series().get(0).values());
        assertEquals(List.of("ALIPAY"), snapshot.charts().get(1).categories());
        assertEquals(List.of(1000d), snapshot.charts().get(1).series().get(0).values());
        String note = snapshot.notes().stream().filter(item -> item.contains("多币种"))
                .findFirst().orElseThrow();
        assertTrue(note.contains("USD"), note);
        assertTrue(note.contains("不换算汇率"), note);
    }

    /**
     * 多币种且没有 CNY：牌面取金额最大的币种，并在副标里带出币种码
     */
    @Test
    @DisplayName("多币种无 CNY：牌面取金额最大的币种并在副标标出")
    void shouldPickLargestCurrencyWhenNoCny() {
        stubBaseline(List.of(new CurrencyAmount("EUR", 1L, money("100.00")),
                        new CurrencyAmount("USD", 4L, money("500.00"))), 5L,
                new PendingStat(0L, 0L), List.of(), 0L,
                List.of(new DayAmount(LocalDate.now(), "USD", money("500.00")),
                        new DayAmount(LocalDate.now(), "EUR", money("100.00"))),
                List.of());

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals(500d, kpi(snapshot, "paid"));
        OverviewKpi paidKpi = snapshot.kpis().stream()
                .filter(item -> "paid".equals(item.key())).findFirst().orElseThrow();
        assertTrue(paidKpi.hint().contains("USD"), paidKpi.hint());
        assertEquals(List.of(0d, 0d, 0d, 0d, 0d, 0d, 500d),
                snapshot.charts().get(0).series().get(0).values());
    }

    /**
     * 失败告警：今日支付失败 5 笔（阈值含）→ CRITICAL
     */
    @Test
    @DisplayName("告警：今日失败 5 笔 → CRITICAL")
    void shouldAlertOnFailedPayments() {
        stubBaseline(emptyPaid(), 0L, new PendingStat(0L, 0L),
                List.of(), 5L, List.of(), List.of());

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals(1, snapshot.alerts().size());
        assertEquals(OverviewAlertLevel.CRITICAL, snapshot.alerts().get(0).level());
        assertTrue(snapshot.alerts().get(0).text().contains("5"), snapshot.alerts().get(0).text());
    }

    /**
     * 超时告警：超时未支付 10 笔（阈值含）→ WARNING，且与失败告警可以并存
     */
    @Test
    @DisplayName("告警：超时未支付 10 笔 → WARNING（与失败告警可并存）")
    void shouldAlertOnStalePending() {
        stubBaseline(emptyPaid(), 0L, new PendingStat(18L, 10L),
                List.of(), 6L, List.of(), List.of());

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals(2, snapshot.alerts().size());
        assertEquals(OverviewAlertLevel.CRITICAL, snapshot.alerts().get(0).level());
        assertEquals(OverviewAlertLevel.WARNING, snapshot.alerts().get(1).level());
        assertTrue(snapshot.alerts().get(1).text().contains("10"), snapshot.alerts().get(1).text());
    }

    /**
     * 无租户上下文：四个数都是 0，但必须留下"为什么是 0"的说明
     */
    @Test
    @DisplayName("无租户上下文：KPI 全 0 并留下口径说明")
    void shouldDegradeWithoutTenant() {
        OverviewSnapshot snapshot = provider.build(OverviewContext.of(1L, null, Set.of("sys:pay:list")));

        assertEquals(0d, kpi(snapshot, "paid"));
        assertEquals(0d, kpi(snapshot, "pending"));
        assertTrue(snapshot.notes().stream().anyMatch(note -> note.contains("未识别租户")));
    }

    /**
     * 无权限码：入口不下发（下发再让前端隐藏等于把入口清单白送）
     */
    @Test
    @DisplayName("无支付单权限：不下发入口")
    void shouldHideLinkWithoutPermission() {
        stubBaseline(emptyPaid(), 0L, new PendingStat(0L, 0L),
                List.of(), 0L, List.of(), List.of());

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:user:list")));

        assertFalse(snapshot.links().stream().anyMatch(link -> "pay-orders".equals(link.key())));
    }

    /**
     * 对账差异告警：金额不一致 → CRITICAL，另有未处置差异时再补 WARNING
     */
    @Test
    @DisplayName("告警：对账金额不一致 → CRITICAL，未处置差异 → WARNING")
    void shouldAlertOnReconcileDiff() {
        stubBaseline(emptyPaid(), 0L, new PendingStat(0L, 0L),
                List.of(), 0L, List.of(), List.of());
        when(statQuery.openDiffCount(anyLong())).thenReturn(3L);
        when(statQuery.openAmountMismatchCount(anyLong())).thenReturn(1L);

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals(2, snapshot.alerts().size());
        assertEquals(OverviewAlertLevel.CRITICAL, snapshot.alerts().get(0).level());
        assertTrue(snapshot.alerts().get(0).text().contains("金额不一致"));
        assertEquals(OverviewAlertLevel.WARNING, snapshot.alerts().get(1).level());
        assertEquals(3d, kpi(snapshot, "reconcileDiff"));
    }

    /**
     * 归档断流告警：3 天没成功 → WARNING（归档是无人值守作业，不报就彻底无声）
     */
    @Test
    @DisplayName("告警：归档断流 3 天 → WARNING")
    void shouldAlertOnArchiveStale() {
        stubBaseline(emptyPaid(), 0L, new PendingStat(0L, 0L),
                List.of(), 0L, List.of(), List.of());
        when(archiveMonitor.staleDays()).thenReturn(3L);

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals(1, snapshot.alerts().size());
        assertEquals(OverviewAlertLevel.WARNING, snapshot.alerts().get(0).level());
        assertTrue(snapshot.alerts().get(0).text().contains("3 天未成功"),
                snapshot.alerts().get(0).text());
    }

    /**
     * 积压告警：热表积压到阈值 → WARNING（数据没丢，但查询延迟会先出问题）
     */
    @Test
    @DisplayName("告警：热表积压 50000 行 → WARNING")
    void shouldAlertOnArchiveBacklog() {
        stubBaseline(emptyPaid(), 0L, new PendingStat(0L, 0L),
                List.of(), 0L, List.of(), List.of());
        when(archiveMonitor.hotBacklogTotal()).thenReturn(50_000L);

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertEquals(1, snapshot.alerts().size());
        assertEquals(OverviewAlertLevel.WARNING, snapshot.alerts().get(0).level());
        assertTrue(snapshot.alerts().get(0).text().contains("50000"),
                snapshot.alerts().get(0).text());
    }

    /**
     * 从未成功（-1）与未刷新（0）都不告警：否则每次发版在 3 点归档之前都会假报一次
     */
    @Test
    @DisplayName("归档从未成功或未刷新：不告警")
    void shouldNotAlertWhenArchiveUninitialized() {
        stubBaseline(emptyPaid(), 0L, new PendingStat(0L, 0L),
                List.of(), 0L, List.of(), List.of());
        when(archiveMonitor.staleDays()).thenReturn(PayArchiveMonitor.UNINITIALIZED);
        when(archiveMonitor.hotBacklogTotal()).thenReturn(0L);

        OverviewSnapshot snapshot = provider.build(contextWith(Set.of("sys:pay:list")));

        assertTrue(snapshot.alerts().isEmpty(), "部署后首轮归档之前不该报归档问题");
    }

    /**
     * 造上下文
     *
     * @param permissions 权限码
     * @return 上下文
     */
    private OverviewContext contextWith(Set<String> permissions) {
        return OverviewContext.of(1L, TENANT_ID, permissions);
    }

    /**
     * 单币种收款小计
     *
     * @param orders 笔数
     * @param amount 金额
     * @return CNY 小计
     */
    private List<CurrencyAmount> cny(long orders, String amount) {
        return List.of(new CurrencyAmount("CNY", orders, money(amount)));
    }

    /**
     * 无收款
     *
     * @return 空列表
     */
    private List<CurrencyAmount> emptyPaid() {
        return List.of();
    }

    /**
     * 单币种退款小计
     *
     * @param amount 金额
     * @return CNY 退款小计（1 笔）
     */
    private List<CurrencyAmount> refunds(String amount) {
        return List.of(new CurrencyAmount("CNY", 1L, money(amount)));
    }

    /**
     * 金额
     *
     * @param value 文本金额
     * @return 金额对象
     */
    private BigDecimal money(String value) {
        return new BigDecimal(value);
    }

    /**
     * 桩：六个统计口全部按参数返回
     *
     * @param paid         收款分币种小计
     * @param createdToday 今日建单数
     * @param pending      待支付统计
     * @param refunds      今日退款分币种小计
     * @param failed       今日支付失败笔数
     * @param trend        按天 + 币种趋势
     * @param channels     渠道 + 币种聚合
     */
    private void stubBaseline(List<CurrencyAmount> paid, long createdToday, PendingStat pending,
                              List<CurrencyAmount> refunds, long failed,
                              List<DayAmount> trend, List<ChannelAmount> channels) {
        when(statQuery.paidBetween(anyLong(), any(LocalDateTime.class), any(LocalDateTime.class)))
                .thenReturn(paid);
        when(statQuery.createdBetween(anyLong(), any(LocalDateTime.class), any(LocalDateTime.class)))
                .thenReturn(createdToday);
        when(statQuery.pending(anyLong(), any(LocalDateTime.class))).thenReturn(pending);
        when(statQuery.refundBetween(anyLong(), any(LocalDateTime.class), any(LocalDateTime.class)))
                .thenReturn(refunds);
        when(statQuery.failedPaymentsBetween(anyLong(), any(LocalDateTime.class), any(LocalDateTime.class)))
                .thenReturn(failed);
        when(statQuery.paidByDay(anyLong(), any(LocalDateTime.class), any(LocalDateTime.class)))
                .thenReturn(trend);
        when(statQuery.paidByChannel(anyLong(), any(LocalDateTime.class), any(LocalDateTime.class)))
                .thenReturn(channels);
        when(statQuery.openDiffCount(anyLong())).thenReturn(0L);
        when(statQuery.openAmountMismatchCount(anyLong())).thenReturn(0L);
    }

    /**
     * 取指标值
     *
     * @param snapshot 快照
     * @param key      指标键
     * @return 数值
     */
    private double kpi(OverviewSnapshot snapshot, String key) {
        return snapshot.kpis().stream().filter(item -> key.equals(item.key()))
                .findFirst().orElseThrow().value();
    }
}
