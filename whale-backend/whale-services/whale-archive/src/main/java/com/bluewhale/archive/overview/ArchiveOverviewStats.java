package com.bluewhale.archive.overview;

import java.time.LocalDate;
import java.util.List;

/**
 * 文库（ARCHIVE 归档司）统计快照。
 *
 * <p>口径与 {@code ArchiveStatsVO}（{@code GET /archive/v1/stats}）同源：
 * 条目按 {@code item_status} 三态（0 待整理 / 1 已归档 / 2 已销毁）各 count 一次，
 * 归档量按 {@code archived_at} 落天。<b>密级分布不进牌面</b>——密级是读权限维度
 * （秘密要 {@code sys:archive:secret:read}），概览只有一个权限码，把"秘密 N 份"
 * 挂在只有浏览权限的屏风上等于把裁剪绕过去了。</p>
 *
 * @param itemTotal      条目总数
 * @param itemPending    待整理（item_status=0）
 * @param itemArchived   已归档（item_status=1）
 * @param itemDestroyed  已销毁（item_status=2）
 * @param archivedToday  今日归档数（archived_at 在今天零点之后）
 * @param archivedRecent 近七日归档数（含今日）
 * @param syncFailed     同步台账失败数（archive_source_record.sync_status=2）
 * @param recentDays     近七日逐日归档量（最早在前）
 * @author BlueWhale
 */
public record ArchiveOverviewStats(
        long itemTotal,
        long itemPending,
        long itemArchived,
        long itemDestroyed,
        long archivedToday,
        long archivedRecent,
        long syncFailed,
        List<DailyArchived> recentDays) {

    /**
     * 逐日归档量。
     *
     * @param day   归档日（零点）
     * @param count 当日归档条数（按 archived_at 落天）
     */
    public record DailyArchived(LocalDate day, long count) {
    }

    /**
     * 近七日各天的归档量（升序）。
     *
     * @return 七天数据
     */
    public List<Long> recentCounts() {
        return recentDays.stream().map(DailyArchived::count).toList();
    }

    /**
     * 近七日各天的日期标签。
     *
     * @return 七天标签
     */
    public List<LocalDate> recentDates() {
        return recentDays.stream().map(DailyArchived::day).toList();
    }
}
