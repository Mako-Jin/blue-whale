package com.bluewhale.im.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.bluewhale.im.po.ImAgentBindingPo;
import com.bluewhale.im.po.ImAgentRunPo;
import com.bluewhale.im.po.ImConversationPo;
import com.bluewhale.im.po.ImMessagePo;
import com.bluewhale.im.mapper.ImAgentBindingMapper;
import com.bluewhale.im.mapper.ImAgentRunMapper;
import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImMessageMapper;
import com.bluewhale.im.support.AgentStreamClient;
import com.bluewhale.im.support.ImMetrics;
import com.bluewhale.im.ws.ImMessageBroadcaster;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.RejectedExecutionException;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ImAgentChatService} 单元测试：SSE 事件转 WS 帧、回复落库、失败降级。
 *
 * @author BlueWhale
 */
class ImAgentChatServiceTest {

    private static final long CONVERSATION_ID = 100L;

    private static final long USER_ID = 10L;

    private static final long BOT_USER_ID = 900000000000000001L;

    private static final long REPLY_ID = 700L;

    /**
     * 纯 Mockito 单测需手动初始化表信息缓存，否则 Lambda 条件解析列名失败。
     */
    static {
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, ImAgentBindingPo.class);
        TableInfoHelper.initTableInfo(assistant, ImAgentRunPo.class);
        TableInfoHelper.initTableInfo(assistant, ImConversationPo.class);
        TableInfoHelper.initTableInfo(assistant, ImMessagePo.class);
    }

    private final ImAgentBindingMapper bindingMapper = mock(ImAgentBindingMapper.class);

    private final ImAgentRunMapper runMapper = mock(ImAgentRunMapper.class);

    private final ImConversationMapper conversationMapper = mock(ImConversationMapper.class);

    private final ImMessageMapper messageMapper = mock(ImMessageMapper.class);

    private final MessageSeqAllocator seqAllocator = mock(MessageSeqAllocator.class);

    private final ImMessageBroadcaster broadcaster = mock(ImMessageBroadcaster.class);

    private final AgentStreamClient client = mock(AgentStreamClient.class);

    private final ImBotService botService = mock(ImBotService.class);

    private final StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);

    private final ValueOperations<String, String> valueOperations = mock(ValueOperations.class);

    private final ThreadPoolTaskExecutor executor = mock(ThreadPoolTaskExecutor.class);

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    private final ImMetrics metrics = mock(ImMetrics.class);

    private final ImAgentChatService service = new ImAgentChatService(bindingMapper, runMapper,
            conversationMapper, messageMapper, seqAllocator, broadcaster, client, botService,
            redisTemplate, objectMapper, metrics, executor, 20);

    /**
     * 绑定 Redis 值操作桩，默认允许首次触发。
     */
    @BeforeEach
    void setUp() {
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(true);
    }

    @Test
    @DisplayName("成功链路：meta/delta/done 转帧，回复以 BOT 落库并推进序号")
    void shouldStreamAndPersistReply() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(eq(CONVERSATION_ID), anyLong())).thenReturn(6L);
        when(runMapper.insert(any(ImAgentRunPo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImAgentRunPo.class).setId(900L);
            return 1;
        });
        when(messageMapper.insert(any(ImMessagePo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImMessagePo.class).setId(REPLY_ID);
            return 1;
        });
        doAnswer(invocation -> {
            AgentStreamClient.EventHandler handler = invocation.getArgument(3);
            handler.onEvent("meta", "{\"conversationId\":\"300\",\"intent\":\"ARCH\",\"degraded\":false}");
            handler.onEvent("delta", "{\"text\":\"你好\"}");
            handler.onEvent("tool", "{\"name\":\"search\",\"result\":\"ok\"}");
            handler.onEvent("done", "{\"tokens\":5,\"degraded\":false,\"citations\":[{\"title\":\"doc\"}]}");
            return null;
        }).when(client).stream(anyString(), eq(USER_ID), any(), any());

        service.onUserMessage(userMessage(), "sys:im:chat");

        verify(broadcaster).broadcastFrame(eq(CONVERSATION_ID),
                argThat(frame -> "agent.meta".equals(frame.get("type"))));
        verify(broadcaster).broadcastFrame(eq(CONVERSATION_ID),
                argThat(frame -> "agent.delta".equals(frame.get("type")) && "你好".equals(frame.get("text"))));
        verify(broadcaster).broadcastFrame(eq(CONVERSATION_ID),
                argThat(frame -> "agent.done".equals(frame.get("type"))
                        && String.valueOf(REPLY_ID).equals(frame.get("messageId"))));

        ArgumentCaptor<ImMessagePo> messageCaptor = ArgumentCaptor.forClass(ImMessagePo.class);
        verify(messageMapper).insert(messageCaptor.capture());
        assertEquals("BOT", messageCaptor.getValue().getSenderType());
        assertEquals(Long.valueOf(BOT_USER_ID), messageCaptor.getValue().getSenderId());
        assertEquals("你好", messageCaptor.getValue().getContent());
        verify(conversationMapper).update(any(), any());

        verify(runMapper).update(any(), argThat(wrapper -> true));
    }

    @Test
    @DisplayName("限流：超过每分钟上限时落提示消息且不触发智能体")
    void shouldRejectWhenRateLimited() throws Exception {
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(eq(CONVERSATION_ID), anyLong())).thenReturn(6L);
        when(valueOperations.increment(anyString())).thenReturn(21L);
        when(messageMapper.insert(any(ImMessagePo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImMessagePo.class).setId(REPLY_ID);
            return 1;
        });

        service.onUserMessage(userMessage(), "sys:im:chat");

        verify(executor, never()).execute(any());
        verify(client, never()).stream(anyString(), any(), any(), any());
        ArgumentCaptor<ImMessagePo> messageCaptor = ArgumentCaptor.forClass(ImMessagePo.class);
        verify(messageMapper).insert(messageCaptor.capture());
        assertEquals("BOT", messageCaptor.getValue().getSenderType());
        assertEquals("TEXT", messageCaptor.getValue().getContentType());
        assertTrue(messageCaptor.getValue().getContent().contains("过于频繁"));
        verify(broadcaster).broadcast(eq(CONVERSATION_ID), any());
    }

    @Test
    @DisplayName("确认链路：confirm 事件落 CARD 消息、运行置 WAITING_CONFIRM 并推送卡片帧")
    void shouldPersistCardAndWaitConfirm() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(eq(CONVERSATION_ID), anyLong())).thenReturn(6L);
        when(runMapper.insert(any(ImAgentRunPo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImAgentRunPo.class).setId(900L);
            return 1;
        });
        when(messageMapper.insert(any(ImMessagePo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImMessagePo.class).setId(REPLY_ID);
            return 1;
        });
        doAnswer(invocation -> {
            AgentStreamClient.EventHandler handler = invocation.getArgument(3);
            handler.onEvent("confirm", "{\"confirmationId\":\"c-1\",\"operation\":\"form.definition.create\","
                    + "\"summary\":\"创建表单定义：示例（demo）\",\"permission\":\"sys:ai:ops:form\","
                    + "\"expiresAt\":\"2026-10-24T12:00:00\"}");
            return null;
        }).when(client).stream(anyString(), eq(USER_ID), any(), any());

        service.onUserMessage(userMessage(), "sys:ai:ops:form");

        ArgumentCaptor<ImMessagePo> messageCaptor = ArgumentCaptor.forClass(ImMessagePo.class);
        verify(messageMapper, times(1)).insert(messageCaptor.capture());
        assertEquals("CARD", messageCaptor.getValue().getContentType());
        assertEquals("BOT", messageCaptor.getValue().getSenderType());
        assertTrue(messageCaptor.getValue().getContent().contains("\"confirmationId\":\"c-1\""));
        // runId 随卡片落库，前端刷新后仍可确认
        assertTrue(messageCaptor.getValue().getContent().contains("\"runId\":\"900\""));

        verify(broadcaster).broadcastFrame(eq(CONVERSATION_ID),
                argThat(frame -> "agent.confirm".equals(frame.get("type"))
                        && "c-1".equals(frame.get("confirmationId"))));
        verify(runMapper, times(1)).update(any(), any());
    }

    @Test
    @DisplayName("失败链路：智能体异常时落系统提示并推送 agent.error")
    void shouldDegradeWhenAgentFails() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(eq(CONVERSATION_ID), anyLong())).thenReturn(6L);
        when(runMapper.insert(any(ImAgentRunPo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImAgentRunPo.class).setId(900L);
            return 1;
        });
        when(messageMapper.insert(any(ImMessagePo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImMessagePo.class).setId(REPLY_ID);
            return 1;
        });
        doAnswer(invocation -> {
            throw new IOException("因权限不足被拒绝");
        }).when(client).stream(anyString(), anyLong(), any(), any());

        service.onUserMessage(userMessage(), "sys:im:chat");

        verify(broadcaster).broadcastFrame(eq(CONVERSATION_ID),
                argThat(frame -> "agent.error".equals(frame.get("type"))));
        ArgumentCaptor<ImMessagePo> messageCaptor = ArgumentCaptor.forClass(ImMessagePo.class);
        verify(messageMapper).insert(messageCaptor.capture());
        assertEquals("SYSTEM", messageCaptor.getValue().getSenderType());
        assertEquals("智能体暂时不可用，请稍后重试", messageCaptor.getValue().getContent());
    }

    @Test
    @DisplayName("跳过链路：非 BOT 会话不调用智能体")
    void shouldSkipNonBotConversation() throws Exception {
        ImConversationPo single = new ImConversationPo();
        single.setId(CONVERSATION_ID);
        single.setType("SINGLE");
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(single);

        service.onUserMessage(userMessage(), null);

        verify(executor, never()).execute(any(Runnable.class));
        verify(client, never()).stream(anyString(), anyLong(), any(), any());
    }

    @Test
    @DisplayName("跳过链路：无启用绑定不调用智能体")
    void shouldSkipWhenNoBinding() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(null);

        service.onUserMessage(userMessage(), null);

        verify(botService, never()).botUserId();
        verify(client, never()).stream(anyString(), anyLong(), any(), any());
    }

    @Test
    @DisplayName("跳过链路：机器人自身消息不重复触发")
    void shouldSkipBotMessages() {
        ImMessagePo botMessage = userMessage();
        botMessage.setSenderType("BOT");

        service.onUserMessage(botMessage, null);

        verify(executor, never()).execute(any(Runnable.class));
    }

    @Test
    @DisplayName("群聊：@蓝鲸助手 触发智能体并透传权限码")
    void shouldTriggerGroupWhenMentioningBot() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(groupConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botName()).thenReturn("蓝鲸助手");
        stubSuccessfulStream();

        service.onUserMessage(groupMessage("@蓝鲸助手 平台架构如何？"), "sys:im:chat");

        verify(client).stream(anyString(), eq(USER_ID), eq("sys:im:chat"), any());
    }

    @Test
    @DisplayName("群聊：未 @ 机器人时不触发")
    void shouldSkipGroupWithoutMention() throws Exception {
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(groupConversation());
        when(botService.botName()).thenReturn("蓝鲸助手");

        service.onUserMessage(groupMessage("大家好"), null);

        verify(executor, never()).execute(any(Runnable.class));
        verify(client, never()).stream(anyString(), anyLong(), any(), any());
    }

    @Test
    @DisplayName("群聊：首次 @ 时自愈补齐绑定并触发")
    void shouldCreateBindingForGroupOnFirstMention() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(groupConversation());
        when(bindingMapper.selectOne(any())).thenReturn(null);
        when(botService.botName()).thenReturn("蓝鲸助手");
        when(botService.ensureGroupBinding(CONVERSATION_ID)).thenReturn(binding());
        stubSuccessfulStream();

        service.onUserMessage(groupMessage("@蓝鲸助手 你好"), null);

        verify(botService).ensureGroupBinding(CONVERSATION_ID);
        verify(client).stream(anyString(), eq(USER_ID), any(), any());
    }

    @Test
    @DisplayName("去重：同一消息重复投递只触发一次")
    void shouldTriggerOncePerMessage() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(valueOperations.setIfAbsent(anyString(), anyString(), any(Duration.class))).thenReturn(true, false);
        stubSuccessfulStream();

        service.onUserMessage(userMessage(), null);
        service.onUserMessage(userMessage(), null);

        verify(executor, times(1)).execute(any(Runnable.class));
    }

    @Test
    @DisplayName("线程池饱和：拒绝异常不外抛，落系统繁忙提示并释放触发占位")
    void shouldDegradeWhenExecutorRejected() throws Exception {
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(eq(CONVERSATION_ID), anyLong())).thenReturn(6L);
        when(messageMapper.insert(any(ImMessagePo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImMessagePo.class).setId(REPLY_ID);
            return 1;
        });
        doThrow(new RejectedExecutionException("queue full")).when(executor).execute(any(Runnable.class));

        assertDoesNotThrow(() -> service.onUserMessage(userMessage(), "sys:im:chat"));

        ArgumentCaptor<ImMessagePo> messageCaptor = ArgumentCaptor.forClass(ImMessagePo.class);
        verify(messageMapper).insert(messageCaptor.capture());
        assertEquals("SYSTEM", messageCaptor.getValue().getSenderType());
        assertTrue(messageCaptor.getValue().getContent().contains("繁忙"));
        verify(broadcaster).broadcast(eq(CONVERSATION_ID), any());
        /* 占位被释放，用户重发才能再次触发 */
        verify(redisTemplate).delete(anyString());
        verify(client, never()).stream(anyString(), any(), any(), any());
    }

    @Test
    @DisplayName("运行记录建不起来：落系统提示且不抛，不调用智能体也不推 error 帧")
    void shouldNotifyWhenRunCannotStart() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(eq(CONVERSATION_ID), anyLong())).thenReturn(6L);
        when(runMapper.insert(any(ImAgentRunPo.class))).thenThrow(new IllegalStateException("db down"));
        when(messageMapper.insert(any(ImMessagePo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImMessagePo.class).setId(REPLY_ID);
            return 1;
        });

        assertDoesNotThrow(() -> service.onUserMessage(userMessage(), "sys:im:chat"));

        verify(client, never()).stream(anyString(), anyLong(), any(), any());
        ArgumentCaptor<ImMessagePo> messageCaptor = ArgumentCaptor.forClass(ImMessagePo.class);
        verify(messageMapper).insert(messageCaptor.capture());
        assertEquals("SYSTEM", messageCaptor.getValue().getSenderType());
        assertTrue(messageCaptor.getValue().getContent().contains("暂时不可用"));
        verify(broadcaster).broadcast(eq(CONVERSATION_ID), any());
        /* 没有 runId 的 agent.error 前端会直接丢弃，推了也没意义 */
        verify(broadcaster, never()).broadcastFrame(anyLong(), any());
    }

    @Test
    @DisplayName("失败提示也落不了库：运行记录仍收尾为失败并推 agent.error")
    void shouldCloseRunEvenWhenDegradePersistFails() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(eq(CONVERSATION_ID), anyLong())).thenReturn(6L);
        when(runMapper.insert(any(ImAgentRunPo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImAgentRunPo.class).setId(900L);
            return 1;
        });
        doAnswer(invocation -> {
            throw new IOException("agent down");
        }).when(client).stream(anyString(), anyLong(), any(), any());
        when(messageMapper.insert(any(ImMessagePo.class))).thenThrow(new IllegalStateException("db down"));

        assertDoesNotThrow(() -> service.onUserMessage(userMessage(), "sys:im:chat"));

        /* persistReply 重试三次后仍失败，但 finishRun 必须执行，否则 run 永久 RUNNING */
        verify(runMapper).update(any(), any());
        verify(broadcaster).broadcastFrame(eq(CONVERSATION_ID),
                argThat(frame -> "agent.error".equals(frame.get("type"))));
        verify(broadcaster, never()).broadcast(anyLong(), any());
    }

    @Test
    @DisplayName("限流提示落库失败不外抛，发送接口不会变成 500")
    void shouldNotThrowWhenRateLimitHintFails() throws Exception {
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(eq(CONVERSATION_ID), anyLong())).thenReturn(6L);
        when(valueOperations.increment(anyString())).thenReturn(21L);
        when(messageMapper.insert(any(ImMessagePo.class))).thenThrow(new IllegalStateException("db down"));

        assertDoesNotThrow(() -> service.onUserMessage(userMessage(), "sys:im:chat"));

        verify(executor, never()).execute(any());
        verify(client, never()).stream(anyString(), anyLong(), any(), any());
    }

    @Test
    @DisplayName("回复落库：序号冲突重试时基数前进")
    void shouldAdvanceBaseSeqOnReplyRetry() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(CONVERSATION_ID, 5L)).thenReturn(6L);
        when(seqAllocator.next(CONVERSATION_ID, 6L)).thenReturn(7L);
        when(runMapper.insert(any(ImAgentRunPo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImAgentRunPo.class).setId(900L);
            return 1;
        });
        doThrow(new DuplicateKeyException("dup")).doAnswer(invocation -> {
            invocation.getArgument(0, ImMessagePo.class).setId(REPLY_ID);
            return 1;
        }).when(messageMapper).insert(any(ImMessagePo.class));
        stubSuccessfulStream();

        service.onUserMessage(userMessage(), "sys:im:chat");

        verify(seqAllocator).next(CONVERSATION_ID, 6L);
        verify(broadcaster).broadcastFrame(eq(CONVERSATION_ID),
                argThat(frame -> "agent.done".equals(frame.get("type"))));
    }

    @Test
    @DisplayName("运行记录收尾失败：回答已落库，仍推 agent.done 且不降级")
    void shouldKeepAnswerWhenRunFinishFails() throws Exception {
        stubRunnableExecutor();
        when(conversationMapper.selectById(CONVERSATION_ID)).thenReturn(botConversation());
        when(bindingMapper.selectOne(any())).thenReturn(binding());
        when(botService.botUserId()).thenReturn(BOT_USER_ID);
        when(seqAllocator.next(eq(CONVERSATION_ID), anyLong())).thenReturn(6L);
        when(runMapper.insert(any(ImAgentRunPo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImAgentRunPo.class).setId(900L);
            return 1;
        });
        when(messageMapper.insert(any(ImMessagePo.class))).thenAnswer(invocation -> {
            invocation.getArgument(0, ImMessagePo.class).setId(REPLY_ID);
            return 1;
        });
        doThrow(new IllegalStateException("db down")).when(runMapper).update(any(), any());
        stubSuccessfulStream();

        assertDoesNotThrow(() -> service.onUserMessage(userMessage(), "sys:im:chat"));

        verify(broadcaster).broadcastFrame(eq(CONVERSATION_ID),
                argThat(frame -> "agent.done".equals(frame.get("type"))));
        /* 只有回答一条消息，没有追加 SYSTEM 失败提示 */
        verify(messageMapper, times(1)).insert(any(ImMessagePo.class));
        verify(broadcaster, never()).broadcastFrame(eq(CONVERSATION_ID),
                argThat(frame -> "agent.error".equals(frame.get("type"))));
    }

    /**
     * 让线程池在当前线程同步执行，便于断言。
     */
    private void stubRunnableExecutor() {
        doAnswer(invocation -> {
            invocation.getArgument(0, Runnable.class).run();
            return null;
        }).when(executor).execute(any(Runnable.class));
    }

    /**
     * 桩：智能体返回增量与完成事件。
     *
     * @throws Exception 记录桩时可能抛出受检异常
     */
    private void stubSuccessfulStream() throws Exception {
        doAnswer(invocation -> {
            AgentStreamClient.EventHandler handler = invocation.getArgument(3);
            handler.onEvent("delta", "{\"text\":\"你好\"}");
            handler.onEvent("done", "{\"tokens\":1}");
            return null;
        }).when(client).stream(anyString(), anyLong(), any(), any());
    }

    /**
     * 构造 BOT 会话。
     *
     * @return 会话实体
     */
    private static ImConversationPo botConversation() {
        ImConversationPo conversation = new ImConversationPo();
        conversation.setId(CONVERSATION_ID);
        conversation.setType("BOT");
        conversation.setOwnerId(USER_ID);
        conversation.setLastSeq(5L);
        return conversation;
    }

    /**
     * 构造群聊会话。
     *
     * @return 会话实体
     */
    private static ImConversationPo groupConversation() {
        ImConversationPo conversation = new ImConversationPo();
        conversation.setId(CONVERSATION_ID);
        conversation.setType("GROUP");
        conversation.setTitle("项目群");
        conversation.setOwnerId(USER_ID);
        conversation.setLastSeq(5L);
        return conversation;
    }

    /**
     * 构造指定内容的用户消息。
     *
     * @param content 消息内容
     * @return 消息实体
     */
    private static ImMessagePo groupMessage(String content) {
        ImMessagePo message = userMessage();
        message.setContent(content);
        return message;
    }

    /**
     * 构造机器人绑定。
     *
     * @return 绑定实体
     */
    private static ImAgentBindingPo binding() {
        ImAgentBindingPo binding = new ImAgentBindingPo();
        binding.setId(50L);
        binding.setConversationId(CONVERSATION_ID);
        binding.setBotUserId(BOT_USER_ID);
        binding.setEnabled(1);
        return binding;
    }

    /**
     * 构造用户消息。
     *
     * @return 消息实体
     */
    private static ImMessagePo userMessage() {
        ImMessagePo message = new ImMessagePo();
        message.setId(400L);
        message.setConversationId(CONVERSATION_ID);
        message.setSenderId(USER_ID);
        message.setSenderType("USER");
        message.setContentType("TEXT");
        message.setContent("平台架构如何？");
        message.setStatus(1);
        return message;
    }
}
