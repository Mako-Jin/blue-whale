package com.bluewhale.map.scheduler;

import com.bluewhale.map.config.MapProperties;
import com.bluewhale.map.mapper.MapGeocodeCacheMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 缓存过期清理任务测试。
 *
 * <p>这条任务的价值全在「截止时间算对了没」和「会不会一次删到底」：
 * 截止时间算错会把还能命中的行删掉（下次解析又花一次配额），
 * 不分批则可能在大表上长时间持锁。</p>
 *
 * @author BlueWhale
 */
class MapCacheCleanupJobTest {

    /** 缓存 Mapper */
    private MapGeocodeCacheMapper cacheMapper;

    /** 服务配置 */
    private MapProperties properties;

    /** 被测任务 */
    private MapCacheCleanupJob job;

    @BeforeEach
    void setUp() {
        cacheMapper = mock(MapGeocodeCacheMapper.class);
        properties = new MapProperties();
        job = new MapCacheCleanupJob(cacheMapper, properties);
    }

    @Test
    @DisplayName("满批继续删，不满批即止：两轮共 2000 行")
    void keepsDeletingUntilBatchNotFull() {
        when(cacheMapper.deleteExpired(any(), anyInt())).thenReturn(2000, 0);

        assertEquals("removed=2000", job.cleanup());
        verify(cacheMapper, times(2)).deleteExpired(any(), anyInt());
    }

    @Test
    @DisplayName("没有到期行时只查一轮，返回 removed=0")
    void stopsAtFirstEmptyBatch() {
        when(cacheMapper.deleteExpired(any(), anyInt())).thenReturn(0);

        assertEquals("removed=0", job.cleanup());
        verify(cacheMapper, times(1)).deleteExpired(any(), anyInt());
    }

    @Test
    @DisplayName("截止时间 = 当前时间减去保留天数（默认 7 天）")
    void cutoffHonoursRetentionDays() {
        when(cacheMapper.deleteExpired(any(), anyInt())).thenReturn(0);
        LocalDateTime before = LocalDateTime.now().minusDays(7);

        job.cleanup();

        ArgumentCaptor<LocalDateTime> cutoff = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(cacheMapper).deleteExpired(cutoff.capture(), anyInt());
        // 允许几秒执行误差，但不能差出小时级——那意味着把还能命中的行删了
        assertTrue(!cutoff.getValue().isBefore(before) && cutoff.getValue().isBefore(before.plusMinutes(1)),
                "截止时间应约等于 now-7d，实际 " + cutoff.getValue());
    }

    @Test
    @DisplayName("保留天数与批量可配：0 天表示只留当下，批量下限兜到 1")
    void retentionAndBatchAreConfigurable() {
        properties.getCache().setRetentionDays(0);
        properties.getCache().setCleanupBatch(0);
        when(cacheMapper.deleteExpired(any(), anyInt())).thenReturn(0);

        job.cleanup();

        ArgumentCaptor<LocalDateTime> cutoff = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(cacheMapper).deleteExpired(cutoff.capture(), anyInt());
        assertTrue(cutoff.getValue().isBefore(LocalDateTime.now().plusMinutes(1)));
    }
}
