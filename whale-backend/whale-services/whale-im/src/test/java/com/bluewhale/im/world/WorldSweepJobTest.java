package com.bluewhale.im.world;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * {@link WorldSweepJob} 单元测试：遍历全部场景、只对确有超时的场景发帧、开关生效。
 *
 * @author BlueWhale
 */
class WorldSweepJobTest {

    private final WorldChannelService channelService = mock(WorldChannelService.class);

    private final WorldSessionRegistry registry = mock(WorldSessionRegistry.class);

    @Test
    @DisplayName("遍历全部场景：有超时才发退场帧，摘要计数正确")
    void shouldSweepEverySceneAndSendOnlyWhenStale() {
        WorldSweepJob job = new WorldSweepJob(channelService, registry, true);
        when(channelService.sceneKeys()).thenReturn(List.of("city", "suburb"));
        WorldChannelService.Broadcast stale = new WorldChannelService.Broadcast(
                List.of(2L, 3L), Map.of("type", WorldFrames.TYPE_LEAVE));
        when(channelService.sweepStale("city")).thenReturn(stale);
        when(channelService.sweepStale("suburb")).thenReturn(null);

        String summary = job.sweep();

        verify(channelService).sweepStale("city");
        verify(channelService).sweepStale("suburb");
        verify(registry).send(List.of(2L, 3L), stale.frame());
        assertEquals("scenes=2, swept=1", summary);
    }

    @Test
    @DisplayName("没有任何场景时不报错也不发帧")
    void shouldHandleEmptySceneList() {
        WorldSweepJob job = new WorldSweepJob(channelService, registry, true);
        when(channelService.sceneKeys()).thenReturn(List.of());

        assertEquals("scenes=0, swept=0", job.sweep());
        verifyNoInteractions(registry);
    }

    @Test
    @DisplayName("关闭开关时直接跳过，不读场景也不发帧")
    void shouldSkipWhenDisabled() {
        WorldSweepJob job = new WorldSweepJob(channelService, registry, false);

        String summary = job.sweep();

        assertTrue(summary.startsWith("skipped"));
        verify(channelService, never()).sceneKeys();
        verifyNoInteractions(registry);
    }
}
