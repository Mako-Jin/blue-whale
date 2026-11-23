package com.bluewhale.archive.overview;

import com.bluewhale.archive.mapper.ArchiveItemMapper;
import com.bluewhale.archive.mapper.ArchiveSourceRecordMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * {@link ArchiveOverviewStatsService} 单元测试：租户闸口、三态与同步账的取数、逐日窗口。
 *
 * <p>{@code selectCount} 的入参是包装器对象，按条件回放比断言 SQL 片段稳；
 * 代价是加一次查询就要同步改这里的喂数顺序——这是刻意接受的：派生算错会让
 * 屏风上的"待整理"与告警条对不上，比测试脆弱更难查。</p>
 *
 * @author BlueWhale
 */
class ArchiveOverviewStatsServiceTest {

    private final ArchiveItemMapper itemMapper = mock(ArchiveItemMapper.class);

    private final ArchiveSourceRecordMapper sourceRecordMapper = mock(ArchiveSourceRecordMapper.class);

    private final ArchiveOverviewStatsService service = new ArchiveOverviewStatsService(itemMapper, sourceRecordMapper);

    /** 固定时钟：2026-11-23 10:00（近七日窗口从 11-17 起算） */
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 23, 10, 0);

    /**
     * 按调用顺序喂条目计数：总数、待整理、已归档、已销毁、今日归档、近七日归档、逐日七次。
     *
     * @param counts 顺序计数
     */
    private void stubItems(long... counts) {
        Long[] boxed = java.util.Arrays.stream(counts).boxed().toArray(Long[]::new);
        when(itemMapper.selectCount(any())).thenReturn(boxed[0],
                java.util.Arrays.copyOfRange(boxed, 1, boxed.length));
    }

    /**
     * 喂同步失败计数。
     *
     * @param failed 失败数
     */
    private void stubSyncFailed(long failed) {
        when(sourceRecordMapper.selectCount(any())).thenReturn(failed);
    }

    @Test
    @DisplayName("缺租户直接抛：宁可让屏风降级，也不显示跨租户的和")
    void shouldRejectMissingTenant() {
        assertThatThrownBy(() -> service.snapshot(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("tenantId");
    }

    @Test
    @DisplayName("空库全零：七根柱都在，值全为 0（屏风不能因为没数据就没有横轴）")
    void shouldReturnZerosForEmptyHall() {
        stubItems(0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L, 0L);
        stubSyncFailed(0L);

        ArchiveOverviewStats stats = service.snapshot(9001L, NOW);

        assertThat(stats.itemTotal()).isZero();
        assertThat(stats.itemPending()).isZero();
        assertThat(stats.itemArchived()).isZero();
        assertThat(stats.itemDestroyed()).isZero();
        assertThat(stats.archivedToday()).isZero();
        assertThat(stats.archivedRecent()).isZero();
        assertThat(stats.syncFailed()).isZero();
        assertThat(stats.recentDays()).hasSize(7);
        assertThat(stats.recentDays()).allMatch(day -> day.count() == 0L);
    }

    @Test
    @DisplayName("四笔账各取一次：三态 + 今日/近七日归档 + 同步失败")
    void shouldCollectAllBooks() {
        stubItems(30L, 4L, 24L, 2L, 3L, 9L, 1L, 0L, 2L, 1L, 0L, 2L, 3L);
        stubSyncFailed(2L);

        ArchiveOverviewStats stats = service.snapshot(9001L, NOW);

        assertThat(stats.itemTotal()).isEqualTo(30L);
        assertThat(stats.itemPending()).isEqualTo(4L);
        assertThat(stats.itemArchived()).isEqualTo(24L);
        assertThat(stats.itemDestroyed()).isEqualTo(2L);
        assertThat(stats.archivedToday()).isEqualTo(3L);
        assertThat(stats.archivedRecent()).isEqualTo(9L);
        assertThat(stats.syncFailed()).isEqualTo(2L);
    }

    @Test
    @DisplayName("逐日窗口：七根柱按 11-17 → 11-23 升序，值按喂数顺序落位")
    void shouldFillDailyWindow() {
        stubItems(1L, 0L, 1L, 0L, 0L, 1L, 1L, 2L, 3L, 0L, 0L, 0L, 0L);
        stubSyncFailed(0L);

        ArchiveOverviewStats stats = service.snapshot(9001L, NOW);

        assertThat(stats.recentDays()).hasSize(7);
        assertThat(stats.recentDays().get(0).day()).isEqualTo(NOW.toLocalDate().minusDays(6));
        assertThat(stats.recentDays().get(0).count()).isEqualTo(1L);
        assertThat(stats.recentDays().get(1).count()).isEqualTo(2L);
        assertThat(stats.recentDays().get(2).count()).isEqualTo(3L);
        assertThat(stats.recentDates().get(6)).isEqualTo(NOW.toLocalDate());
    }

    @Test
    @DisplayName("空值按 0 兜底：count 给 null 不能抛")
    void shouldTolerateNullCounts() {
        when(itemMapper.selectCount(any())).thenReturn(null, null, null, null, null, null,
                null, null, null, null, null, null, null);
        when(sourceRecordMapper.selectCount(any())).thenReturn(null);

        ArchiveOverviewStats stats = service.snapshot(9001L, NOW);

        assertThat(stats.itemTotal()).isZero();
        assertThat(stats.syncFailed()).isZero();
        assertThat(stats.recentDays()).hasSize(7);
    }
}
