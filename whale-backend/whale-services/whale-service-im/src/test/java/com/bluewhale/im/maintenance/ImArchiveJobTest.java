package com.bluewhale.im.maintenance;

import com.bluewhale.im.mapper.ImAgentRunMapper;
import com.bluewhale.im.mapper.ImMessageMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ImArchiveJob} 单元测试：分批搬迁、开关空转与跳过 last_message_id。
 *
 * @author BlueWhale
 */
class ImArchiveJobTest {

    private final ImMessageMapper messageMapper = mock(ImMessageMapper.class);

    private final ImAgentRunMapper runMapper = mock(ImAgentRunMapper.class);

    private final ImArchiveJob job = new ImArchiveJob(messageMapper, runMapper, true, 90, 2);

    @Test
    @DisplayName("按批搬迁运行记录与消息，并删除已归档热数据")
    void shouldArchiveInBatches() {
        when(runMapper.selectArchivableIds(any(LocalDateTime.class), eq(2)))
                .thenReturn(List.of(1L, 2L), List.of());
        when(messageMapper.selectArchivableIds(any(LocalDateTime.class), eq(2)))
                .thenReturn(List.of(3L));

        assertEquals("agentRuns=2, messages=1", job.archive());

        verify(runMapper).archiveByIds(List.of(1L, 2L));
        verify(runMapper).deleteByIds(List.of(1L, 2L));
        verify(messageMapper).archiveByIds(List.of(3L));
        verify(messageMapper).deleteByIds(List.of(3L));
    }

    @Test
    @DisplayName("关闭时任务空转完成，不查询也不删除")
    void shouldSkipWhenDisabled() {
        ImArchiveJob disabled = new ImArchiveJob(messageMapper, runMapper, false, 90, 2);

        assertEquals("skipped: im archive disabled", disabled.archive());

        verify(messageMapper, never()).selectArchivableIds(any(), anyInt());
        verify(runMapper, never()).selectArchivableIds(any(), anyInt());
    }
}
