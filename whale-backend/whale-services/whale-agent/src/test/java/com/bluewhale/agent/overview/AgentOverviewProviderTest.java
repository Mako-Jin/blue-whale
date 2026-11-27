package com.bluewhale.agent.overview;

import com.bluewhale.overview.OverviewContext;
import com.bluewhale.overview.model.OverviewAlert;
import com.bluewhale.overview.model.OverviewAlertLevel;
import com.bluewhale.overview.model.OverviewChart;
import com.bluewhale.overview.model.OverviewKpi;
import com.bluewhale.overview.model.OverviewLink;
import com.bluewhale.overview.model.OverviewSnapshot;
import com.bluewhale.overview.model.OverviewTone;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link AgentOverviewProvider} 单元测试：四张牌的口径提示、语气分档、近七日柱图、
 * 告警分条与两个入口（含侧堂谋士名册）。
 *
 * @author BlueWhale
 */
class AgentOverviewProviderTest {

    private final AgentOverviewStatsService statsService = mock(AgentOverviewStatsService.class);

    private final AgentOverviewProvider provider = new AgentOverviewProvider(statsService);

    /**
     * 构造一份问策台账。
     *
     * @param conversations 会话总数
     * @param today         今日新增会话
     * @param messages      消息总数
     * @param recent        近七日消息
     * @param pending       待人点头
     * @param expiredWeek   近七日到期作废
     * @param docs          文档总数
     * @param failed        索引失败
     * @param daily         近七日逐日消息
     * @return 统计快照
     */
    private static AgentOverviewStats stats(long conversations, long today, long messages, long recent,
            long pending, long expiredWeek, long docs, long failed, long... daily) {
        LocalDate anchor = LocalDate.of(2026, 11, 23);
        List<AgentOverviewStats.DailyMessages> days = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            days.add(new AgentOverviewStats.DailyMessages(anchor.minusDays(6 - i),
                    i < daily.length ? daily[i] : 0L));
        }
        return new AgentOverviewStats(conversations, today, messages, recent, pending, expiredWeek,
                docs, failed, days);
    }

    /**
     * 一屏"平安无事"的账本：8 个会话、32 条消息、没有卡住的确认、文档全部可检索。
     *
     * <p>逐日给 5 条消息（不是 0）：七根全 0 会命中"近七日没人来问策"的 INFO，
     * 这份账本的用途恰恰是"一条告警都不该有"。</p>
     *
     * @return 统计快照
     */
    private static AgentOverviewStats quiet() {
        return stats(8L, 1L, 32L, 5L, 0L, 0L, 12L, 0L, 1L, 0L, 2L, 0L, 1L, 1L, 0L);
    }

    /**
     * 造一个只带租户的调用上下文（provider 只看 tenantId）。
     *
     * @param tenantId 租户 ID
     * @return 上下文
     */
    private static OverviewContext context(Long tenantId) {
        return OverviewContext.of(null, tenantId, Set.of());
    }

    /**
     * 按 key 索引指标。
     *
     * @param snapshot 快照
     * @return key → 指标
     */
    private static Map<String, OverviewKpi> kpis(OverviewSnapshot snapshot) {
        return snapshot.kpis().stream().collect(Collectors.toMap(OverviewKpi::key, kpi -> kpi));
    }

    /**
     * 按级别筛告警条。
     *
     * @param snapshot 快照
     * @param level    级别
     * @return 该级别的告警
     */
    private static List<OverviewAlert> alertsOf(OverviewSnapshot snapshot, OverviewAlertLevel level) {
        return snapshot.alerts().stream().filter(alert -> alert.level() == level).toList();
    }

    @Test
    @DisplayName("四张牌按顺序：问策会话 / 问答消息 / 待人点头 / 索引失败")
    void shouldExposeFourKpisInOrder() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(snapshot.service()).isEqualTo("agent");
        assertThat(snapshot.nodeKey()).isEqualTo("zhinang-stage");
        assertThat(snapshot.title()).isEqualTo("智囊院");
        assertThat(snapshot.kpis()).extracting(OverviewKpi::key)
                .containsExactly("conversations", "messages", "approvals", "index-failed");
        assertThat(snapshot.kpis()).extracting(OverviewKpi::label)
                .containsExactly("问策会话", "问答消息", "待人点头", "索引失败");
        assertThat(snapshot.kpis().get(0).value()).isEqualTo(8d);
        assertThat(snapshot.kpis().get(1).value()).isEqualTo(32d);
    }

    @Test
    @DisplayName("租户 ID 显式透传给统计服务（provider 线程没有 TenantContext）")
    void shouldPassTenantIdToStats() {
        when(statsService.snapshot(4321L)).thenReturn(quiet());

        provider.build(context(4321L));

        verify(statsService).snapshot(4321L);
    }

    @Test
    @DisplayName("会话提示：今天没人来就不写副标，不写成 +0")
    void shouldHintQuietToday() {
        when(statsService.snapshot(9001L)).thenReturn(stats(5L, 0L, 20L, 3L, 0L, 0L, 4L, 0L));

        assertThat(kpis(provider.build(context(9001L))).get("conversations").hint()).isNull();
    }

    @Test
    @DisplayName("会话提示：空院的说明走备注（副标只承载数据摘要）")
    void shouldHintEmptyConversations() {
        when(statsService.snapshot(9001L)).thenReturn(stats(0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L));

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(kpis(snapshot).get("conversations").hint()).isNull();
        assertThat(snapshot.notes()).contains("还没有人来问");
    }

    @Test
    @DisplayName("消息提示：给出平均轮次，冷清与\"问两句就走\"能分开")
    void shouldHintAverageTurns() {
        when(statsService.snapshot(9001L)).thenReturn(stats(4L, 1L, 12L, 0L, 0L, 0L, 3L, 0L));

        assertThat(kpis(provider.build(context(9001L))).get("messages").hint())
                .isEqualTo("平均 3.0 条/会话 · 近七日 0");
    }

    @Test
    @DisplayName("待人点头：卡住就黄，提示卡住的条数")
    void shouldWarnOnPendingApprovals() {
        when(statsService.snapshot(9001L)).thenReturn(stats(4L, 0L, 12L, 3L, 2L, 0L, 3L, 0L));

        OverviewKpi approvals = kpis(provider.build(context(9001L))).get("approvals");

        assertThat(approvals.tone()).isEqualTo(OverviewTone.WARN);
        assertThat(approvals.hint()).isEqualTo("卡住 2 · 近七日作废 0");
        assertThat(approvals.value()).isEqualTo(2d);
    }

    @Test
    @DisplayName("待人点头：没有卡住但近七日有作废，仍给黄灯（作废意味着操作没执行）")
    void shouldWarnOnExpiredApprovals() {
        when(statsService.snapshot(9001L)).thenReturn(stats(4L, 0L, 12L, 3L, 0L, 3L, 3L, 0L));

        OverviewKpi approvals = kpis(provider.build(context(9001L))).get("approvals");

        assertThat(approvals.tone()).isEqualTo(OverviewTone.WARN);
        assertThat(approvals.hint()).isEqualTo("卡住 0 · 近七日作废 3");
    }

    @Test
    @DisplayName("待人点头：都清干净才是绿灯")
    void shouldBeGoodWhenNoApprovals() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        OverviewKpi approvals = kpis(provider.build(context(9001L))).get("approvals");

        assertThat(approvals.tone()).isEqualTo(OverviewTone.GOOD);
        assertThat(approvals.hint()).isNull();
        assertThat(provider.build(context(9001L)).notes()).contains("没有待办");
    }

    @Test
    @DisplayName("索引失败：有失败就红灯，提示里带分母（不然看不出严重程度）")
    void shouldFlagFailedDocs() {
        when(statsService.snapshot(9001L)).thenReturn(stats(2L, 0L, 8L, 2L, 0L, 0L, 40L, 3L));

        OverviewKpi index = kpis(provider.build(context(9001L))).get("index-failed");

        assertThat(index.value()).isEqualTo(3d);
        assertThat(index.tone()).isEqualTo(OverviewTone.BAD);
        assertThat(index.hint()).isEqualTo("共 40 份 · 检索不到 3 份");
    }

    @Test
    @DisplayName("索引失败：知识库空着时说\"还空着\"，不说\"全部可检索\"")
    void shouldHintEmptyKnowledge() {
        when(statsService.snapshot(9001L)).thenReturn(stats(0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L));

        OverviewSnapshot snapshot = provider.build(context(9001L));
        OverviewKpi index = kpis(snapshot).get("index-failed");

        assertThat(index.hint()).isNull();
        assertThat(snapshot.notes()).contains("知识库还空着");
        assertThat(index.tone()).isEqualTo(OverviewTone.GOOD);
    }

    @Test
    @DisplayName("近七日柱图：七根柱、横轴是月-日、今天的值在最后")
    void shouldPaintSevenBarTrend() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        OverviewSnapshot snapshot = provider.build(context(9001L));
        OverviewChart chart = snapshot.charts().get(0);

        assertThat(snapshot.charts()).hasSize(1);
        assertThat(chart.key()).isEqualTo("message-trend");
        assertThat(chart.type()).isEqualTo("bar");
        assertThat(chart.categories()).hasSize(7);
        assertThat(chart.categories().get(0)).isEqualTo("11-17");
        assertThat(chart.categories().get(6)).isEqualTo("11-23");
        assertThat(chart.series().get(0).values()).hasSize(7);
        assertThat(chart.series().get(0).values().get(6)).isEqualTo(0d);
    }

    @Test
    @DisplayName("两个入口：主殿问策会话、侧堂谋士名册（权限码各归各的）")
    void shouldRegisterBothEntrances() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(snapshot.links()).extracting(OverviewLink::key)
                .containsExactly("agent-conversations", "asst-definitions");
        assertThat(snapshot.links()).extracting(OverviewLink::path)
                .containsExactly("/agent/v1/conversation/page", "/assistant/v1/definitions/page");
        assertThat(snapshot.links()).extracting(OverviewLink::permission)
                .containsExactly("sys:agent:chat", "sys:assistant:define");
    }

    @Test
    @DisplayName("告警：卡住的写操作只报 WARNING（是安全机制，不是故障）")
    void shouldAlertPendingAsWarning() {
        when(statsService.snapshot(9001L)).thenReturn(stats(4L, 0L, 12L, 3L, 2L, 0L, 3L, 0L));

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(alertsOf(snapshot, OverviewAlertLevel.CRITICAL)).isEmpty();
        assertThat(alertsOf(snapshot, OverviewAlertLevel.WARNING))
                .anyMatch(alert -> alert.text().contains("卡在等人点头"));
    }

    @Test
    @DisplayName("告警：索引失败要说清\"列表里看着正常\"，否则没人会去修")
    void shouldAlertFailedDocs() {
        when(statsService.snapshot(9001L)).thenReturn(stats(2L, 0L, 8L, 2L, 0L, 0L, 40L, 3L));

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(alertsOf(snapshot, OverviewAlertLevel.WARNING))
                .anyMatch(alert -> alert.text().contains("索引失败") && alert.text().contains("看着是正常的"));
    }

    @Test
    @DisplayName("告警：空院只报一条 INFO，不叠\"近七日没人\"")
    void shouldAlertEmptyHallOnce() {
        when(statsService.snapshot(9001L)).thenReturn(stats(0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L));

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(snapshot.alerts()).hasSize(1);
        assertThat(snapshot.alerts().get(0).level()).isEqualTo(OverviewAlertLevel.INFO);
        assertThat(snapshot.alerts().get(0).text()).contains("还空着");
    }

    @Test
    @DisplayName("告警：有会话但七日无消息时报\"清静\"，语气是中性的")
    void shouldAlertQuietWeek() {
        when(statsService.snapshot(9001L)).thenReturn(stats(6L, 0L, 20L, 0L, 0L, 0L, 3L, 0L,
                0L, 0L, 0L, 0L, 0L, 0L, 0L));

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(alertsOf(snapshot, OverviewAlertLevel.INFO))
                .anyMatch(alert -> alert.text().contains("清静"));
    }

    @Test
    @DisplayName("全绿账本不报任何告警：告警条只留给欠账")
    void shouldStaySilentWhenAllGood() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        assertThat(provider.build(context(9001L)).alerts()).isEmpty();
    }
}
