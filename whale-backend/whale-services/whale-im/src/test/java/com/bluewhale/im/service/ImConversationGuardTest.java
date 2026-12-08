package com.bluewhale.im.service;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.im.po.ImConversationPo;
import com.bluewhale.im.po.ImConversationMemberPo;
import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ImConversationGuard} 单元测试：会话缺失、跨租户与非成员统一拒绝。
 *
 * @author BlueWhale
 */
class ImConversationGuardTest {

    private static final long USER_ID = 10L;

    private static final long CONVERSATION_ID = 100L;

    private static final long TENANT_ID = 1L;

    private final ImConversationMapper conversationMapper = mock(ImConversationMapper.class);

    private final ImConversationMemberMapper memberMapper = mock(ImConversationMemberMapper.class);

    private final ImConversationGuard guard = new ImConversationGuard(conversationMapper, memberMapper);

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("requireMember：会话不存在时拒绝")
    void shouldRejectMissingConversation() {
        when(conversationMapper.selectByIdWithTenant(anyLong())).thenReturn(null);

        assertThrows(BizException.class, () -> guard.requireMember(CONVERSATION_ID, USER_ID));
    }

    @Test
    @DisplayName("requireMember：非会话成员时拒绝")
    void shouldRejectNonMember() {
        TenantContext.set(TENANT_ID);
        when(conversationMapper.selectByIdWithTenant(anyLong())).thenReturn(conversation(TENANT_ID));
        when(memberMapper.selectOne(any())).thenReturn(null);

        assertThrows(BizException.class, () -> guard.requireMember(CONVERSATION_ID, USER_ID));
    }

    @Test
    @DisplayName("requireMember：会话归属其它租户时拒绝，且不再查成员表")
    void shouldRejectCrossTenantConversation() {
        TenantContext.set(TENANT_ID);
        when(conversationMapper.selectByIdWithTenant(anyLong())).thenReturn(conversation(2L));

        assertThrows(BizException.class, () -> guard.requireMember(CONVERSATION_ID, USER_ID));
        verify(memberMapper, never()).selectOne(any());
    }

    @Test
    @DisplayName("requireMember：成员校验通过时返回会话")
    void shouldReturnConversationForMember() {
        TenantContext.set(TENANT_ID);
        ImConversationPo conversation = conversation(TENANT_ID);
        when(conversationMapper.selectByIdWithTenant(anyLong())).thenReturn(conversation);
        when(memberMapper.selectOne(any())).thenReturn(new ImConversationMemberPo());

        assertSame(conversation, guard.requireMember(CONVERSATION_ID, USER_ID));
    }

    @Test
    @DisplayName("requireMember：无租户上下文时与插件口径一致，不做租户比对")
    void shouldSkipTenantCheckWithoutContext() {
        ImConversationPo conversation = conversation(2L);
        when(conversationMapper.selectByIdWithTenant(anyLong())).thenReturn(conversation);
        when(memberMapper.selectOne(any())).thenReturn(new ImConversationMemberPo());

        assertSame(conversation, guard.requireMember(CONVERSATION_ID, USER_ID));
    }

    /**
     * 构造指定租户的会话。
     *
     * @param tenantId 归属租户
     * @return 会话实体
     */
    private static ImConversationPo conversation(Long tenantId) {
        ImConversationPo conversation = new ImConversationPo();
        conversation.setId(CONVERSATION_ID);
        conversation.setTenantId(tenantId);
        return conversation;
    }
}
