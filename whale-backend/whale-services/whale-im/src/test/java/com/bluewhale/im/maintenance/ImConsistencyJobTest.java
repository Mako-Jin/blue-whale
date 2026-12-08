package com.bluewhale.im.maintenance;

import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * {@link ImConsistencyJob} 单元测试：三类巡检计数、禁用空转与单类失败隔离。
 *
 * @author BlueWhale
 */
class ImConsistencyJobTest {

    private final ImConversationMapper conversationMapper = mock(ImConversationMapper.class);

    private final ImConversationMemberMapper memberMapper = mock(ImConversationMemberMapper.class);

    private final ImConsistencyJob job = new ImConsistencyJob(conversationMapper, memberMapper, true);

    @Test
    @DisplayName("三类不一致分别计数并汇总")
    void shouldCountAllKinds() {
        when(conversationMapper.selectSeqDrift(anyInt())).thenReturn(List.of(
                Map.<String, Object>of("conversationId", 1L, "tenantId", 1L, "lastSeq", 5L, "maxSeq", 3L)));
        when(conversationMapper.selectBrokenLastMessage(anyInt())).thenReturn(List.of(
                Map.<String, Object>of("conversationId", 2L, "tenantId", 1L, "lastMessageId", 99L)));
        when(memberMapper.selectCursorOverflow(anyInt())).thenReturn(List.of(
                Map.<String, Object>of("conversationId", 3L, "userId", 7L, "lastReadSeq", 9L, "lastSeq", 4L)));

        assertEquals("seqDrift=1, brokenLastMessage=1, cursorOverflow=1", job.inspect());
    }

    @Test
    @DisplayName("关闭时任务空转返回 skipped")
    void shouldSkipWhenDisabled() {
        ImConsistencyJob disabled = new ImConsistencyJob(conversationMapper, memberMapper, false);

        assertEquals("skipped: im consistency disabled", disabled.inspect());
    }

    @Test
    @DisplayName("单类查询失败不影响其余巡检")
    void shouldIsolateQueryFailure() {
        when(conversationMapper.selectSeqDrift(anyInt())).thenThrow(new IllegalStateException("db down"));
        when(conversationMapper.selectBrokenLastMessage(anyInt())).thenReturn(List.of());
        when(memberMapper.selectCursorOverflow(anyInt())).thenReturn(List.of());

        assertEquals("seqDrift=0, brokenLastMessage=0, cursorOverflow=0", job.inspect());
    }
}
