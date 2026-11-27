package com.bluewhale.archive.overview;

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
import static org.mockito.Mockito.when;

/**
 * {@link ArchiveOverviewProvider} 单元测试：四张牌的口径提示、语气分档、近七日柱图、
 * 告警分条、单入口与密级不进牌面。
 *
 * @author BlueWhale
 */
class ArchiveOverviewProviderTest {

    private final ArchiveOverviewStatsService statsService = mock(ArchiveOverviewStatsService.class);

    private final ArchiveOverviewProvider provider = new ArchiveOverviewProvider(statsService);

    /**
     * 构造一份归档台账。
     *
     * @param total     条目总数
     * @param pending   待整理
     * @param archived  已归档
     * @param destroyed 已销毁
     * @param today     今日归档
     * @param recent    近七日归档
     * @param failed    同步失败
     * @param daily     近七日逐日归档
     * @return 统计快照
     */
    private static ArchiveOverviewStats stats(long total, long pending, long archived, long destroyed,
            long today, long recent, long failed, long... daily) {
        LocalDate anchor = LocalDate.of(2026, 11, 23);
        List<ArchiveOverviewStats.DailyArchived> days = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            days.add(new ArchiveOverviewStats.DailyArchived(anchor.minusDays(6 - i),
                    i < daily.length ? daily[i] : 0L));
        }
        return new ArchiveOverviewStats(total, pending, archived, destroyed, today, recent, failed, days);
    }

    /**
     * 一屏"平安无事"的账本：30 份在册、没有待整理、同步全通。
     *
     * <p>逐日给 2 份归档（不是 0）：七根全 0 会命中"近七日没有新归档"的 INFO，
     * 这份账本的用途恰恰是"一条告警都不该有"。</p>
     *
     * @return 统计快照
     */
    private static ArchiveOverviewStats quiet() {
        return stats(30L, 0L, 26L, 4L, 2L, 14L, 0L, 2L, 1L, 3L, 0L, 2L, 4L, 2L);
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
    @DisplayName("四张牌按顺序：库存条目 / 待整理 / 近七日归档 / 同步失败")
    void shouldExposeFourKpisInOrder() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(snapshot.service()).isEqualTo("archive");
        assertThat(snapshot.nodeKey()).isEqualTo("wenku-stage");
        assertThat(snapshot.title()).isEqualTo("文库");
        assertThat(snapshot.kpis()).extracting(OverviewKpi::key)
                .containsExactly("items", "pending", "archived-7d", "sync-failed");
        assertThat(snapshot.kpis()).extracting(OverviewKpi::label)
                .containsExactly("库存条目", "待整理", "近七日归档", "同步失败");
    }

    @Test
    @DisplayName("存量牌灰灯只报数，欠账牌清零才绿")
    void shouldToneQuietBooksAsFlatAndCleanBooksAsGood() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        Map<String, OverviewKpi> kpi = kpis(provider.build(context(9001L)));

        assertThat(kpi.get("items").tone()).isEqualTo(OverviewTone.FLAT);
        assertThat(kpi.get("archived-7d").tone()).isEqualTo(OverviewTone.FLAT);
        assertThat(kpi.get("pending").tone()).isEqualTo(OverviewTone.GOOD);
        assertThat(kpi.get("sync-failed").tone()).isEqualTo(OverviewTone.GOOD);
    }

    @Test
    @DisplayName("欠账牌有数就黄，提示语先说卡住的档")
    void shouldWarnWhenDebtsOutstanding() {
        when(statsService.snapshot(9001L)).thenReturn(stats(40L, 6L, 30L, 4L, 0L, 0L, 3L));

        Map<String, OverviewKpi> kpi = kpis(provider.build(context(9001L)));

        assertThat(kpi.get("pending").tone()).isEqualTo(OverviewTone.WARN);
        assertThat(kpi.get("pending").hint()).contains("6");
        assertThat(kpi.get("sync-failed").tone()).isEqualTo(OverviewTone.WARN);
        assertThat(kpi.get("sync-failed").hint()).contains("3");
    }

    @Test
    @DisplayName("库存提示带三态拆分：在册与销毁分开报")
    void shouldHintItemComposition() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        OverviewKpi items = kpis(provider.build(context(9001L))).get("items");

        assertThat(items.hint()).contains("在册 26").contains("销毁 4");
    }

    @Test
    @DisplayName("归档提示今日有账报增量，七日无账由备注说清是七日")
    void shouldHintArchivedToday() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());
        assertThat(kpis(provider.build(context(9001L))).get("archived-7d").hint()).contains("今日 +2");

        when(statsService.snapshot(9001L)).thenReturn(stats(5L, 0L, 5L, 0L, 0L, 0L, 0L));
        OverviewSnapshot snapshot = provider.build(context(9001L));
        assertThat(kpis(snapshot).get("archived-7d").hint()).isNull();
        assertThat(snapshot.notes()).contains("七日无新归档");
    }

    @Test
    @DisplayName("近七日柱图：七根柱、按日期升序、label 是月-日")
    void shouldChartSevenDayTrend() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(snapshot.charts()).hasSize(1);
        OverviewChart chart = snapshot.charts().get(0);
        assertThat(chart.key()).isEqualTo("archive-trend");
        assertThat(chart.categories()).hasSize(7);
        assertThat(chart.categories().get(0)).isEqualTo("11-17");
        assertThat(chart.categories().get(6)).isEqualTo("11-23");
        assertThat(chart.series().get(0).values()).containsExactly(2.0, 1.0, 3.0, 0.0, 2.0, 4.0, 2.0);
    }

    @Test
    @DisplayName("单入口：归档台账，权限码 sys:archive:item:list")
    void shouldExposeSingleEntry() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        List<OverviewLink> links = provider.build(context(9001L)).links();

        assertThat(links).hasSize(1);
        assertThat(links.get(0).key()).isEqualTo("archive-items");
        assertThat(links.get(0).label()).isEqualTo("归档台账");
        assertThat(links.get(0).path()).isEqualTo("/archive/v1/item/page");
        assertThat(links.get(0).permission()).isEqualTo("sys:archive:item:list");
    }

    @Test
    @DisplayName("平安无事零告警")
    void shouldStayQuietWhenAllClean() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(snapshot.alerts()).isEmpty();
    }

    @Test
    @DisplayName("待整理与同步失败各一条黄，文案说清差的步骤")
    void shouldWarnForPendingAndSyncFailed() {
        when(statsService.snapshot(9001L)).thenReturn(stats(40L, 6L, 30L, 4L, 0L, 0L, 3L));

        List<OverviewAlert> warnings = alertsOf(provider.build(context(9001L)), OverviewAlertLevel.WARNING);

        assertThat(warnings).hasSize(2);
        assertThat(warnings.get(0).text()).contains("6").contains("待整理").contains("还没上册");
        assertThat(warnings.get(1).text()).contains("3").contains("同步失败").contains("根本不会出现");
    }

    @Test
    @DisplayName("空库报 INFO：院子空不等于出了故障")
    void shouldInfoForEmptyHall() {
        when(statsService.snapshot(9001L)).thenReturn(stats(0L, 0L, 0L, 0L, 0L, 0L, 0L));

        List<OverviewAlert> infos = alertsOf(provider.build(context(9001L)), OverviewAlertLevel.INFO);

        assertThat(infos).hasSize(1);
        assertThat(infos.get(0).text()).contains("还空着");
    }

    @Test
    @DisplayName("有库存但近七日无归档报 INFO（中性语气，不是故障）")
    void shouldInfoForSilentWeek() {
        when(statsService.snapshot(9001L)).thenReturn(stats(20L, 0L, 20L, 0L, 0L, 0L, 0L));

        List<OverviewAlert> infos = alertsOf(provider.build(context(9001L)), OverviewAlertLevel.INFO);

        assertThat(infos).hasSize(1);
        assertThat(infos.get(0).text()).contains("近七日没有新归档");
    }

    @Test
    @DisplayName("note 写明口径：待整理差哪一步、同步失败看不见、密级不进概览")
    void shouldNoteCaliber() {
        when(statsService.snapshot(9001L)).thenReturn(quiet());

        OverviewSnapshot snapshot = provider.build(context(9001L));

        assertThat(String.join("\n", snapshot.notes())).contains("item_status=0").contains("sync_status=2").contains("密级");
    }
}
