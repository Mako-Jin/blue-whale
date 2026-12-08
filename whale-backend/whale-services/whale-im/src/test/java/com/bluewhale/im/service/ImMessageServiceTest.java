package com.bluewhale.im.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.im.config.ImRateLimitProperties;
import com.bluewhale.im.dto.SendMessageRequest;
import com.bluewhale.im.po.ImConversationPo;
import com.bluewhale.im.po.ImConversationMemberPo;
import com.bluewhale.im.po.ImMessagePo;
import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import com.bluewhale.im.mapper.ImMessageMapper;
import com.bluewhale.im.support.AttachmentPayloadValidator;
import com.bluewhale.im.support.ImMetrics;
import com.bluewhale.im.support.ImRateLimiter;
import com.bluewhale.im.support.SensitiveWordFilter;
import com.bluewhale.im.vo.MessagePageVO;
import com.bluewhale.im.ws.ImMessageBroadcaster;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ImMessageService} 单元测试：clientMsgId 幂等、序号分配与冲突重试、游标拉取方向。
 *
 * @author BlueWhale
 */
class ImMessageServiceTest {

    private static final long USER_ID = 10L;

    private static final long CONVERSATION_ID = 100L;

    /**
     * 纯 Mockito 单测不经过 MyBatis 启动流程，需手动初始化表信息缓存，
     * 否则 {@code LambdaUpdateWrapper.set(...)} 解析列名时找不到缓存。
     */
    static {
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, ImConversationPo.class);
        TableInfoHelper.initTableInfo(assistant, ImConversationMemberPo.class);
        TableInfoHelper.initTableInfo(assistant, ImMessagePo.class);
    }

    private final ImMessageMapper messageMapper = mock(ImMessageMapper.class);

    private final ImConversationMapper conversationMapper = mock(ImConversationMapper.class);

    private final ImConversationMemberMapper memberMapper = mock(ImConversationMemberMapper.class);

    private final ImConversationGuard guard = mock(ImConversationGuard.class);

    private final MessageSeqAllocator seqAllocator = mock(MessageSeqAllocator.class);

    private final ImMessageBroadcaster broadcaster = mock(ImMessageBroadcaster.class);

    private final AttachmentPayloadValidator attachmentValidator = mock(AttachmentPayloadValidator.class);

    private final ImRateLimiter rateLimiter = mock(ImRateLimiter.class);

    private final ImMetrics metrics = mock(ImMetrics.class);

    private final ImRateLimitProperties rateLimitProperties = new ImRateLimitProperties();

    private final SensitiveWordFilter sensitiveWordFilter = mock(SensitiveWordFilter.class);

    private final ImMessageService service = new ImMessageService(
            messageMapper, conversationMapper, memberMapper, guard, seqAllocator, broadcaster,
            attachmentValidator, rateLimiter, metrics, rateLimitProperties, sensitiveWordFilter, 120L);

    /**
     * 附件校验默认原样放行，避免影响非附件用例的断言。
     */
    @BeforeEach
    void setUp() {
        when(attachmentValidator.validateAndNormalize(anyString(), anyString()))
                .thenAnswer(invocation -> invocation.getArgument(1));
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(conversation(9L));
        when(rateLimiter.tryAcquire(anyString(), anyString(), anyString(), anyInt(), any(Duration.class)))
                .thenReturn(true);
    }

    @Test
    @DisplayName("send：同一 clientMsgId 重复提交返回首次落库消息，不再插入")
    void sendShouldBeIdempotentByClientMsgId() {
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(conversation(4L));
        ImMessagePo existing = new ImMessagePo();
        existing.setId(900L);
        existing.setSeq(3L);
        when(messageMapper.selectOne(any())).thenReturn(existing);

        ImMessagePo result = service.send(CONVERSATION_ID, USER_ID, request("c-1"));

        assertSame(existing, result);
        verify(messageMapper, never()).insert(any(ImMessagePo.class));
        verify(conversationMapper, never()).update(isNull(), any());
        verify(broadcaster, never()).broadcast(anyLong(), any());
    }

    @Test
    @DisplayName("send：正常路径分配序号、落库并推进会话与发送者已读游标")
    void sendShouldAllocateSeqAndTouchConversation() {
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(conversation(4L));
        when(messageMapper.selectOne(any())).thenReturn(null);
        when(seqAllocator.next(CONVERSATION_ID, 4L)).thenReturn(5L);
        stubInsertId(messageMapper);

        ImMessagePo result = service.send(CONVERSATION_ID, USER_ID, request("c-2"));

        assertEquals(5L, result.getSeq());
        assertEquals("USER", result.getSenderType());
        assertEquals(1, result.getStatus());
        assertEquals("c-2", result.getClientMsgId());
        verify(conversationMapper).update(isNull(), any());
        verify(memberMapper).update(isNull(), any());
        verify(broadcaster).broadcast(eq(CONVERSATION_ID), any());
    }

    @Test
    @DisplayName("send：序号冲突后重试基数前进并成功落库")
    void sendShouldRetryOnSeqConflict() {
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(conversation(4L));
        when(messageMapper.selectOne(any())).thenReturn(null);
        /* 基数必须随重试前进：Redis 不可用时分配器回落为 baseSeq + 1，基数不动会反复撞同一序号 */
        when(seqAllocator.next(CONVERSATION_ID, 4L)).thenReturn(5L);
        when(seqAllocator.next(CONVERSATION_ID, 5L)).thenReturn(6L);
        doThrow(new DuplicateKeyException("dup")).doAnswer(invocation -> {
            ImMessagePo message = invocation.getArgument(0);
            message.setId(901L);
            return 1;
        }).when(messageMapper).insert(any(ImMessagePo.class));

        ImMessagePo result = service.send(CONVERSATION_ID, USER_ID, request("c-3"));

        assertEquals(6L, result.getSeq());
        verify(messageMapper, times(2)).insert(any(ImMessagePo.class));
        verify(seqAllocator).next(CONVERSATION_ID, 5L);
    }

    @Test
    @DisplayName("send：新建会话 last_seq 为空时按 0 起步，不抛 NPE")
    void sendShouldTolerateNullLastSeq() {
        ImConversationPo fresh = conversation(0L);
        fresh.setLastSeq(null);
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(fresh);
        when(messageMapper.selectOne(any())).thenReturn(null);
        when(seqAllocator.next(CONVERSATION_ID, 0L)).thenReturn(1L);
        stubInsertId(messageMapper);

        ImMessagePo result = service.send(CONVERSATION_ID, USER_ID, request("c-5"));

        assertEquals(1L, result.getSeq());
    }

    @Test
    @DisplayName("send：连续序号冲突且无幂等命中时抛业务异常")
    void sendShouldFailAfterMaxAttempts() {
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(conversation(4L));
        when(messageMapper.selectOne(any())).thenReturn(null);
        when(seqAllocator.next(anyLong(), anyLong())).thenReturn(5L);
        when(messageMapper.insert(any(ImMessagePo.class))).thenThrow(new DuplicateKeyException("dup"));

        assertThrows(BizException.class, () -> service.send(CONVERSATION_ID, USER_ID, request("c-4")));
    }

    @Test
    @DisplayName("sendAsBot：会话不存在时拒绝")
    void sendAsBotShouldRejectMissingConversation() {
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(null);

        assertThrows(BizException.class,
                () -> service.sendAsBot(CONVERSATION_ID, 900L, "通知", "n-1"));
        verify(messageMapper, never()).insert(any(ImMessagePo.class));
    }

    @Test
    @DisplayName("sendAsBot：同一 clientMsgId 重复提交返回首次落库消息")
    void sendAsBotShouldBeIdempotent() {
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(conversation(4L));
        ImMessagePo existing = new ImMessagePo();
        existing.setId(910L);
        existing.setSeq(4L);
        when(messageMapper.selectOne(any())).thenReturn(existing);

        ImMessagePo result = service.sendAsBot(CONVERSATION_ID, 900L, "通知", "n-2");

        assertSame(existing, result);
        verify(messageMapper, never()).insert(any(ImMessagePo.class));
        verify(broadcaster, never()).broadcast(anyLong(), any());
    }

    @Test
    @DisplayName("sendAsBot：机器人身份落库、推进会话游标并广播")
    void sendAsBotShouldInsertBotMessage() {
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(conversation(4L));
        when(messageMapper.selectOne(any())).thenReturn(null);
        when(seqAllocator.next(CONVERSATION_ID, 4L)).thenReturn(5L);
        stubInsertId(messageMapper);

        ImMessagePo result = service.sendAsBot(CONVERSATION_ID, 900L, "指派通知", "n-3");

        assertEquals(5L, result.getSeq());
        assertEquals("BOT", result.getSenderType());
        assertEquals("TEXT", result.getContentType());
        assertEquals(900L, result.getSenderId());
        assertEquals("指派通知", result.getContent());
        verify(conversationMapper).update(isNull(), any());
        verify(memberMapper, never()).update(isNull(), any());
        verify(broadcaster).broadcast(eq(CONVERSATION_ID), any());
    }

    @Test
    @DisplayName("history：afterSeq 断线补拉按 seq 升序且 hasMore 正确")
    void historyAfterSeqShouldBeAscending() {
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(conversation(9L));
        when(messageMapper.selectList(any())).thenReturn(List.of(message(6L), message(7L), message(8L)));

        MessagePageVO page = service.history(CONVERSATION_ID, USER_ID, null, 5L, 2);

        assertEquals(2, page.getRecords().size());
        assertEquals(6L, page.getRecords().get(0).getSeq());
        assertEquals(7L, page.getRecords().get(1).getSeq());
        assertTrue(page.isHasMore());
    }

    @Test
    @DisplayName("history：默认最近一页倒序取数后反转为升序")
    void historyLatestShouldReverseToAscending() {
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(conversation(9L));
        when(messageMapper.selectList(any())).thenReturn(List.of(message(9L), message(8L), message(7L)));

        MessagePageVO page = service.history(CONVERSATION_ID, USER_ID, null, null, 2);

        assertEquals(2, page.getRecords().size());
        assertEquals(8L, page.getRecords().get(0).getSeq());
        assertEquals(9L, page.getRecords().get(1).getSeq());
        assertTrue(page.isHasMore());
    }

    @Test
    @DisplayName("recall：非发送者不能撤回")
    void recallShouldRejectNonSender() {
        ImMessagePo message = message(5L);
        message.setSenderId(99L);
        when(messageMapper.selectById(5L)).thenReturn(message);

        assertThrows(BizException.class, () -> service.recall(CONVERSATION_ID, USER_ID, 5L));
        verify(messageMapper, never()).update(isNull(), any());
        verify(broadcaster, never()).broadcastRecalled(anyLong(), anyLong(), anyLong(), anyLong());
    }

    @Test
    @DisplayName("recall：超过撤回时限时拒绝")
    void recallShouldRejectExpiredMessage() {
        ImMessagePo message = message(5L);
        message.setCreateTime(LocalDateTime.now().minusMinutes(10));
        when(messageMapper.selectById(5L)).thenReturn(message);

        assertThrows(BizException.class, () -> service.recall(CONVERSATION_ID, USER_ID, 5L));
        verify(messageMapper, never()).update(isNull(), any());
    }

    @Test
    @DisplayName("recall：已撤回消息重复撤回幂等返回，不再更新与广播")
    void recallShouldBeIdempotent() {
        ImMessagePo message = message(5L);
        message.setStatus(0);
        when(messageMapper.selectById(5L)).thenReturn(message);

        service.recall(CONVERSATION_ID, USER_ID, 5L);

        verify(messageMapper, never()).update(isNull(), any());
        verify(broadcaster, never()).broadcastRecalled(anyLong(), anyLong(), anyLong(), anyLong());
    }

    @Test
    @DisplayName("recall：发送者在时限内撤回成功并广播")
    void recallShouldSucceedAndBroadcast() {
        ImMessagePo message = message(5L);
        message.setCreateTime(LocalDateTime.now().minusSeconds(10));
        when(messageMapper.selectById(5L)).thenReturn(message);

        service.recall(CONVERSATION_ID, USER_ID, 5L);

        verify(messageMapper).update(isNull(), any());
        verify(broadcaster).broadcastRecalled(CONVERSATION_ID, 5L, 5L, USER_ID);
    }

    @Test
    @DisplayName("recall：群管理员可代撤回他人消息且不受时限约束")
    void recallShouldAllowGroupManager() {
        ImConversationPo group = conversation(9L);
        group.setType("GROUP");
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(group);
        ImConversationMemberPo admin = new ImConversationMemberPo();
        admin.setRole("ADMIN");
        when(guard.requireMemberRecord(CONVERSATION_ID, USER_ID)).thenReturn(admin);
        ImMessagePo message = message(5L);
        message.setSenderId(99L);
        message.setCreateTime(LocalDateTime.now().minusHours(1));
        when(messageMapper.selectById(5L)).thenReturn(message);

        service.recall(CONVERSATION_ID, USER_ID, 5L);

        verify(messageMapper).update(isNull(), any());
        verify(broadcaster).broadcastRecalled(CONVERSATION_ID, 5L, 5L, USER_ID);
    }

    @Test
    @DisplayName("recall：消息不属于该会话时拒绝")
    void recallShouldRejectForeignMessage() {
        ImMessagePo message = message(5L);
        message.setConversationId(999L);
        when(messageMapper.selectById(5L)).thenReturn(message);

        assertThrows(BizException.class, () -> service.recall(CONVERSATION_ID, USER_ID, 5L));
    }

    @Test
    @DisplayName("send：群聊被禁言的普通成员拒绝发送")
    void sendShouldRejectMutedGroupMember() {
        ImConversationPo group = conversation(4L);
        group.setType("GROUP");
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(group);
        when(messageMapper.selectOne(any())).thenReturn(null);
        ImConversationMemberPo muted = new ImConversationMemberPo();
        muted.setRole("MEMBER");
        muted.setMuteUntil(LocalDateTime.now().plusHours(1));
        when(guard.requireMemberRecord(CONVERSATION_ID, USER_ID)).thenReturn(muted);

        assertThrows(BizException.class, () -> service.send(CONVERSATION_ID, USER_ID, request("c-mute")));
        verify(messageMapper, never()).insert(any(ImMessagePo.class));
    }

    @Test
    @DisplayName("send：群主/管理员不受禁言约束")
    void sendShouldAllowMutedGroupAdmin() {
        ImConversationPo group = conversation(4L);
        group.setType("GROUP");
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(group);
        when(messageMapper.selectOne(any())).thenReturn(null);
        ImConversationMemberPo admin = new ImConversationMemberPo();
        admin.setRole("ADMIN");
        admin.setMuteUntil(LocalDateTime.now().plusHours(1));
        when(guard.requireMemberRecord(CONVERSATION_ID, USER_ID)).thenReturn(admin);
        when(seqAllocator.next(CONVERSATION_ID, 4L)).thenReturn(5L);
        stubInsertId(messageMapper);

        ImMessagePo result = service.send(CONVERSATION_ID, USER_ID, request("c-admin"));

        assertEquals(5L, result.getSeq());
    }

    /**
     * 构造发送请求
     *
     * @param clientMsgId 客户端消息ID
     * @return 发送请求
     */
    private static SendMessageRequest request(String clientMsgId) {
        SendMessageRequest request = new SendMessageRequest();
        request.setClientMsgId(clientMsgId);
        request.setContentType("TEXT");
        request.setContent("你好");
        return request;
    }

    /**
     * 构造会话
     *
     * @param lastSeq 当前最大序号
     * @return 会话实体
     */
    private static ImConversationPo conversation(long lastSeq) {
        ImConversationPo conversation = new ImConversationPo();
        conversation.setId(CONVERSATION_ID);
        conversation.setLastSeq(lastSeq);
        return conversation;
    }

    /**
     * 构造消息
     *
     * @param seq 序号
     * @return 消息实体
     */
    private static ImMessagePo message(long seq) {
        ImMessagePo message = new ImMessagePo();
        message.setId(seq);
        message.setConversationId(CONVERSATION_ID);
        message.setSeq(seq);
        message.setSenderId(USER_ID);
        message.setSenderType("USER");
        message.setContentType("TEXT");
        message.setContent("m-" + seq);
        message.setStatus(1);
        return message;
    }

    /**
     * 让 mock 的 insert 回填主键
     *
     * @param mapper 消息 Mapper
     */
    private static void stubInsertId(ImMessageMapper mapper) {
        doAnswer(invocation -> {
            ImMessagePo message = invocation.getArgument(0);
            message.setId(800L);
            return 1;
        }).when(mapper).insert(any(ImMessagePo.class));
    }
}
