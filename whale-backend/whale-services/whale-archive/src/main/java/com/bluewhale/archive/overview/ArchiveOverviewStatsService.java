package com.bluewhale.archive.overview;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.bluewhale.archive.entity.ArchiveItem;
import com.bluewhale.archive.entity.ArchiveSourceRecord;
import com.bluewhale.archive.mapper.ArchiveItemMapper;
import com.bluewhale.archive.mapper.ArchiveSourceRecordMapper;
import com.bluewhale.archive.support.ArchiveConstants;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * 文库（ARCHIVE 归档司）统计口径：库存、待整理、归档量、同步失败。
 *
 * <p><b>口径与业务侧同源。</b>三态直接复用 {@link ArchiveConstants} 的
 * {@code ITEM_STATUS_*}（2D 台账、confirm/destroy 两个动作写的是同一套常量）；
 * 同步失败取 {@code archive_source_record.sync_status=FAILED}，与
 * {@code GET /sync/status} 的 failedCount 是同一张表。屏风上的数若与抽屉里的数
 * 对不上，值班的人只会怀疑屏风坏了，不会想到"口径不同"。</p>
 *
 * <p><b>近七日不写 GROUP BY。</b>按天各 count 一次（{@code archived_at} 有索引），
 * 与传信司/智囊院同一套写法：一次 selectList 拉 create_time 在内存按日累加的
 * 优化留给行数大的表，归档是低频动作，七次范围 count 更直白。</p>
 *
 * <p><b>租户 ID 必须显式传入。</b>概览 provider 在独立线程里执行，
 * {@code TenantContext} 为空时租户插件会<b>静默跳过</b>租户条件——屏风上就会出现
 * 全平台的和。传 {@code null} 直接抛：宁可让屏风降级，也不要显示一个错的数。</p>
 *
 * <p>统计只读，不写库：概览被前端按 30s 轮询，任何写操作都会变成"每 30 秒写一次"。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class ArchiveOverviewStatsService {

    /** 趋势窗口（天） */
    static final int TREND_WINDOW_DAYS = 7;

    private final ArchiveItemMapper itemMapper;

    private final ArchiveSourceRecordMapper sourceRecordMapper;

    /**
     * 取一次统计快照。
     *
     * @param tenantId 租户 ID（必填）
     * @return 统计快照
     */
    public ArchiveOverviewStats snapshot(Long tenantId) {
        return snapshot(tenantId, LocalDateTime.now());
    }

    /**
     * 取一次统计快照（时间可注入，便于断言"今日"与"近七日"的窗口边界）。
     *
     * @param tenantId 租户 ID（必填）
     * @param now      当前时刻
     * @return 统计快照
     */
    ArchiveOverviewStats snapshot(Long tenantId, LocalDateTime now) {
        if (tenantId == null) {
            throw new IllegalArgumentException("tenantId is required for archive overview stats");
        }
        LocalDate today = now.toLocalDate();

        long itemTotal = count(itemMapper.selectCount(new LambdaQueryWrapper<ArchiveItem>()));
        long itemPending = count(itemMapper.selectCount(new LambdaQueryWrapper<ArchiveItem>()
                .eq(ArchiveItem::getItemStatus, ArchiveConstants.ITEM_STATUS_PENDING)));
        long itemArchived = count(itemMapper.selectCount(new LambdaQueryWrapper<ArchiveItem>()
                .eq(ArchiveItem::getItemStatus, ArchiveConstants.ITEM_STATUS_ARCHIVED)));
        long itemDestroyed = count(itemMapper.selectCount(new LambdaQueryWrapper<ArchiveItem>()
                .eq(ArchiveItem::getItemStatus, ArchiveConstants.ITEM_STATUS_DESTROYED)));

        long archivedToday = count(itemMapper.selectCount(new LambdaQueryWrapper<ArchiveItem>()
                .eq(ArchiveItem::getItemStatus, ArchiveConstants.ITEM_STATUS_ARCHIVED)
                .ge(ArchiveItem::getArchivedAt, today.atStartOfDay())));
        long archivedRecent = count(itemMapper.selectCount(new LambdaQueryWrapper<ArchiveItem>()
                .eq(ArchiveItem::getItemStatus, ArchiveConstants.ITEM_STATUS_ARCHIVED)
                .ge(ArchiveItem::getArchivedAt, today.minusDays(TREND_WINDOW_DAYS - 1L).atStartOfDay())));

        long syncFailed = count(sourceRecordMapper.selectCount(new LambdaQueryWrapper<ArchiveSourceRecord>()
                .eq(ArchiveSourceRecord::getSyncStatus, ArchiveConstants.SYNC_STATUS_FAILED)));

        return new ArchiveOverviewStats(itemTotal, itemPending, itemArchived, itemDestroyed,
                archivedToday, archivedRecent, syncFailed, dailyArchived(today));
    }

    /**
     * 近七日逐日归档量（按 {@code archived_at} 卡窗口，升序、今天在最后）。
     *
     * @param today 今天
     * @return 七天数据
     */
    private List<ArchiveOverviewStats.DailyArchived> dailyArchived(LocalDate today) {
        List<ArchiveOverviewStats.DailyArchived> days = new ArrayList<>(TREND_WINDOW_DAYS);
        for (int back = TREND_WINDOW_DAYS - 1; back >= 0; back--) {
            LocalDate day = today.minusDays(back);
            long count = count(itemMapper.selectCount(new LambdaQueryWrapper<ArchiveItem>()
                    .eq(ArchiveItem::getItemStatus, ArchiveConstants.ITEM_STATUS_ARCHIVED)
                    .ge(ArchiveItem::getArchivedAt, day.atStartOfDay())
                    .lt(ArchiveItem::getArchivedAt, day.plusDays(1).atStartOfDay())));
            days.add(new ArchiveOverviewStats.DailyArchived(day, count));
        }
        return days;
    }

    /**
     * count 结果兜底：MyBatis-Plus 在无行时可能给 {@code null}。
     *
     * @param value 计数
     * @return 非空计数
     */
    private static long count(Long value) {
        return value == null ? 0L : value;
    }
}
