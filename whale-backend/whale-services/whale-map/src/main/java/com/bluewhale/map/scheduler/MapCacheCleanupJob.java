package com.bluewhale.map.scheduler;

import com.bluewhale.common.jobschedule.ScheduledJob;
import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.mapper.MapGeocodeCacheMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

/**
 * 解析缓存过期清理任务。
 *
 * <p><b>为什么需要它</b>：{@code map_geocode_cache.expire_time} 只决定「读时是否命中」，
 * 过期行不会自己消失；建表时 {@code idx_map_cache_expire} 就是为这条清理建的，
 * {@code expire_time} 列的注释也写着「由清理任务物理删除」——没有这个任务，
 * 缓存表只增不减，地址解析又是高频写，最终会拖慢每次 {@code findRow}。</p>
 *
 * <p><b>为什么保留宽限期而不是过期即删</b>：过期后那段行是排障证据（上周这个地址解析成了哪），
 * 删早了只能去翻供应商账单。宽限期由 {@code whale.map.cache.retention-days} 控制。</p>
 *
 * <p><b>为什么按批删</b>：首次清理可能面对几十万行存量，单条大 DELETE 会长时间持锁并撑大 undo，
 * 因此每批 {@code cleanup-batch} 行、最多 {@link #MAX_ROUNDS} 轮；跑不完下一轮接着删，
 * 不需要一次删干净。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(prefix = "whale.map.cache", name = "cleanup-enabled",
        havingValue = "true", matchIfMissing = true)
public class MapCacheCleanupJob {

    /** 单次任务最大轮次，防止异常数据导致长时间占用连接 */
    private static final int MAX_ROUNDS = 20;

    /** 缓存 Mapper */
    private final MapGeocodeCacheMapper cacheMapper;

    /** 服务配置 */
    private final MapProperties properties;

    /**
     * 按 Cron 清理过期缓存。
     *
     * <p>默认凌晨 4:20 跑：地址解析是白天的高频写，清理要避开；这个点在多数租户的空闲时段，
     * 且与文档回收站清理（3:30）错开，不抢数据库 IO。</p>
     *
     * @return 执行摘要（删除行数）
     */
    @ScheduledJob(code = "map.geocode-cache.cleanup",
            cron = "${whale.map.cache.cleanup-cron:0 20 4 * * *}",
            timeoutSeconds = 600)
    public String cleanup() {
        int retentionDays = Math.max(properties.getCache().getRetentionDays(), 0);
        LocalDateTime cutoff = LocalDateTime.now().minusDays(retentionDays);
        int batch = Math.max(properties.getCache().getCleanupBatch(), 1);
        int removed = 0;
        for (int round = 0; round < MAX_ROUNDS; round++) {
            int deleted = cacheMapper.deleteExpired(cutoff, batch);
            removed += deleted;
            if (deleted < batch) {
                break;
            }
        }
        if (removed > 0) {
            log.info("解析缓存清理完成：removed={}，cutoff={}", removed, cutoff);
        } else {
            log.debug("解析缓存无到期行：cutoff={}", cutoff);
        }
        return "removed=" + removed;
    }
}
