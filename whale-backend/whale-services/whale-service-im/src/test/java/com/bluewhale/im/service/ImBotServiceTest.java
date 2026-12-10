package com.bluewhale.im.service;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.im.config.ImBotsProperties;
import com.bluewhale.im.po.ImAgentBindingPo;
import com.bluewhale.im.po.ImConversationPo;
import com.bluewhale.im.po.ImConversationMemberPo;
import com.bluewhale.im.mapper.ImAgentBindingMapper;
import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import com.bluewhale.im.vo.ConversationVO;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ImBotService} 单元测试：BOT 会话首次创建、幂等返回、绑定补齐。
 *
 * @author BlueWhale
 */
class ImBotServiceTest {

    private static final long USER_ID = 10L;

    private static final long BOT_USER_ID = 900000000000000001L;

    private static final long CONVERSATION_ID = 100L;

    /**
     * 纯 Mockito 单测需手动初始化表信息缓存，否则 Lambda 条件解析列名失败。
     */
    static {
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(new MybatisConfiguration(), "");
        TableInfoHelper.initTableInfo(assistant, ImConversationPo.class);
        TableInfoHelper.initTableInfo(assistant, ImConversationMemberPo.class);
        TableInfoHelper.initTableInfo(assistant, ImAgentBindingPo.class);
    }

    private final ImConversationMapper conversationMapper = mock(ImConversationMapper.class);

    private final ImConversationMemberMapper memberMapper = mock(ImConversationMemberMapper.class);

    private final ImAgentBindingMapper bindingMapper = mock(ImAgentBindingMapper.class);

    private final ImConversationGuard guard = mock(ImConversationGuard.class);

    private final PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);

    private final ImBotService service = new ImBotService(conversationMapper, memberMapper, bindingMapper,
            guard, txManager, botsProperties());

    /**
     * 默认机器人配置（与内置兜底一致）。
     *
     * @return 机器人配置
     */
    private static ImBotsProperties botsProperties() {
        ImBotsProperties properties = new ImBotsProperties();
        ImBotsProperties.Bot bot = new ImBotsProperties.Bot();
        bot.setId("default");
        bot.setName("蓝鲸助手");
        bot.setUserId(BOT_USER_ID);
        bot.setScenario("DEFAULT");
        properties.setBots(List.of(bot));
        return properties;
    }

    /**
     * 恢复读走真实 {@code TransactionTemplate}，mock 事务管理器直接放行。
     */
    ImBotServiceTest() {
        when(txManager.getTransaction(any())).thenReturn(mock(TransactionStatus.class));
    }

    @Test
    @DisplayName("openDefault：首次调用创建 BOT 会话、双成员与绑定")
    void shouldCreateBotConversationOnFirstCall() {
        when(conversationMapper.selectOne(any())).thenReturn(null);
        when(memberMapper.selectOne(any())).thenReturn(null);

        ConversationVO vo = service.openDefault(USER_ID);

        assertEquals("BOT", vo.getType());
        assertEquals("蓝鲸助手", vo.getTitle());
        assertEquals("10", vo.getOwnerId());
        assertEquals(0L, vo.getUnread());

        ArgumentCaptor<ImConversationPo> conversationCaptor = ArgumentCaptor.forClass(ImConversationPo.class);
        verify(conversationMapper).insert(conversationCaptor.capture());
        assertEquals("BOT", conversationCaptor.getValue().getType());

        ArgumentCaptor<ImConversationMemberPo> memberCaptor = ArgumentCaptor.forClass(ImConversationMemberPo.class);
        verify(memberMapper, times(2)).insert(memberCaptor.capture());
        List<ImConversationMemberPo> members = memberCaptor.getAllValues();
        assertEquals(Long.valueOf(USER_ID), members.get(0).getUserId());
        assertEquals("USER", members.get(0).getMemberType());
        assertEquals("OWNER", members.get(0).getRole());
        assertEquals(Long.valueOf(BOT_USER_ID), members.get(1).getUserId());
        assertEquals("BOT", members.get(1).getMemberType());

        ArgumentCaptor<ImAgentBindingPo> bindingCaptor = ArgumentCaptor.forClass(ImAgentBindingPo.class);
        verify(bindingMapper).insert(bindingCaptor.capture());
        assertEquals(Long.valueOf(BOT_USER_ID), bindingCaptor.getValue().getBotUserId());
        assertEquals("DEFAULT", bindingCaptor.getValue().getAgentScenario());
        assertEquals(1, bindingCaptor.getValue().getEnabled());
    }

    @Test
    @DisplayName("openDefault：已存在会话时返回既有会话及未读数，不重复创建")
    void shouldReturnExistingConversation() {
        ImConversationPo conversation = conversation(5L);
        when(conversationMapper.selectOne(any())).thenReturn(conversation);
        ImConversationMemberPo member = new ImConversationMemberPo();
        member.setLastReadSeq(2L);
        when(memberMapper.selectOne(any())).thenReturn(member);
        when(memberMapper.selectCount(any())).thenReturn(1L);
        when(bindingMapper.selectCount(any())).thenReturn(1L);

        ConversationVO vo = service.openDefault(USER_ID);

        assertEquals("100", vo.getId());
        assertEquals(3L, vo.getUnread());
        verify(conversationMapper, never()).insert(any(ImConversationPo.class));
        verify(memberMapper, never()).insert(any(ImConversationMemberPo.class));
        verify(bindingMapper, never()).insert(any(ImAgentBindingPo.class));
    }

    @Test
    @DisplayName("openDefault：绑定缺失时自动补齐绑定")
    void shouldRepairMissingBinding() {
        when(conversationMapper.selectOne(any())).thenReturn(conversation(0L));
        when(memberMapper.selectCount(any())).thenReturn(1L);
        when(bindingMapper.selectCount(any())).thenReturn(0L);
        when(memberMapper.selectOne(any())).thenReturn(null);

        service.openDefault(USER_ID);

        verify(bindingMapper).insert(any(ImAgentBindingPo.class));
        verify(conversationMapper, never()).insert(any(ImConversationPo.class));
    }

    @Test
    @DisplayName("botUserId：返回配置的机器人逻辑用户ID")
    void shouldExposeBotUserId() {
        assertEquals(Long.valueOf(BOT_USER_ID), service.botUserId());
    }

    @Test
    @DisplayName("openDefault：成员缺失时自动补齐用户成员")
    void shouldRepairMissingMembers() {
        when(conversationMapper.selectOne(any())).thenReturn(conversation(0L));
        when(memberMapper.selectCount(any())).thenReturn(0L);
        when(bindingMapper.selectCount(any())).thenReturn(1L);
        when(memberMapper.selectOne(any())).thenReturn(null);

        service.openDefault(USER_ID);

        verify(memberMapper, times(1)).insert(any(ImConversationMemberPo.class));
    }

    @Test
    @DisplayName("botName：返回配置的机器人展示名")
    void shouldExposeBotName() {
        assertEquals("蓝鲸助手", service.botName());
    }

    @Test
    @DisplayName("openBot：按 botId 创建独立会话并写入对应场景")
    void shouldOpenNamedBotConversation() {
        ImBotsProperties properties = new ImBotsProperties();
        ImBotsProperties.Bot assistant = new ImBotsProperties.Bot();
        assistant.setId("assistant");
        assistant.setName("流程助手");
        assistant.setUserId(900000000000000002L);
        assistant.setScenario("WORKFLOW");
        properties.setBots(List.of(assistant));
        ImBotService multi = new ImBotService(conversationMapper, memberMapper, bindingMapper,
                guard, txManager, properties);
        when(conversationMapper.selectOne(any())).thenReturn(null);
        when(memberMapper.selectOne(any())).thenReturn(null);

        ConversationVO vo = multi.openBot(USER_ID, "assistant");

        assertEquals("流程助手", vo.getTitle());
        ArgumentCaptor<ImConversationPo> conversationCaptor = ArgumentCaptor.forClass(ImConversationPo.class);
        verify(conversationMapper).insert(conversationCaptor.capture());
        assertEquals("B:assistant:10", conversationCaptor.getValue().getPairKey());
        ArgumentCaptor<ImAgentBindingPo> bindingCaptor = ArgumentCaptor.forClass(ImAgentBindingPo.class);
        verify(bindingMapper).insert(bindingCaptor.capture());
        assertEquals(Long.valueOf(900000000000000002L), bindingCaptor.getValue().getBotUserId());
        assertEquals("WORKFLOW", bindingCaptor.getValue().getAgentScenario());
    }

    @Test
    @DisplayName("openBot：未知 botId 抛出业务异常")
    void shouldRejectUnknownBot() {
        assertThrows(BizException.class, () -> service.openBot(USER_ID, "missing"));
        verify(conversationMapper, never()).insert(any(ImConversationPo.class));
    }

    @Test
    @DisplayName("ensureGroupBinding：补齐机器人成员与绑定并返回启用绑定")
    void shouldEnsureGroupBinding() {
        ImAgentBindingPo existing = new ImAgentBindingPo();
        existing.setId(50L);
        existing.setConversationId(CONVERSATION_ID);
        existing.setBotUserId(BOT_USER_ID);
        existing.setEnabled(1);
        when(memberMapper.selectCount(any())).thenReturn(0L);
        when(bindingMapper.selectCount(any())).thenReturn(0L);
        when(bindingMapper.selectOne(any())).thenReturn(existing);

        ImAgentBindingPo result = service.ensureGroupBinding(CONVERSATION_ID);

        assertEquals(existing, result);
        ArgumentCaptor<ImConversationMemberPo> memberCaptor = ArgumentCaptor.forClass(ImConversationMemberPo.class);
        verify(memberMapper).insert(memberCaptor.capture());
        assertEquals(Long.valueOf(BOT_USER_ID), memberCaptor.getValue().getUserId());
        assertEquals("BOT", memberCaptor.getValue().getMemberType());
        verify(bindingMapper).insert(any(ImAgentBindingPo.class));
    }

    @Test
    @DisplayName("ensureGroupBinding：已被停用的绑定不重复启用")
    void shouldKeepDisabledGroupBinding() {
        ImAgentBindingPo disabled = new ImAgentBindingPo();
        disabled.setId(50L);
        disabled.setEnabled(0);
        when(memberMapper.selectCount(any())).thenReturn(1L);
        when(bindingMapper.selectCount(any())).thenReturn(1L);
        when(bindingMapper.selectOne(any())).thenReturn(disabled);

        ImAgentBindingPo result = service.ensureGroupBinding(CONVERSATION_ID);

        assertEquals(0, result.getEnabled());
        verify(bindingMapper, never()).insert(any(ImAgentBindingPo.class));
    }

    @Test
    @DisplayName("openDefault：并发首建撞唯一索引时返回已落库会话")
    void shouldRecoverFromDuplicateKeyOnConcurrentCreate() {
        when(conversationMapper.selectOne(any()))
                .thenReturn(null)
                .thenReturn(null)
                .thenReturn(conversation(0L));
        when(conversationMapper.insert(any(ImConversationPo.class)))
                .thenThrow(new DuplicateKeyException("dup"));
        when(memberMapper.selectCount(any())).thenReturn(1L);
        when(bindingMapper.selectCount(any())).thenReturn(1L);

        ConversationVO vo = service.openDefault(USER_ID);

        assertEquals("100", vo.getId());
        verify(conversationMapper, times(1)).insert(any(ImConversationPo.class));
        verify(bindingMapper, never()).insert(any(ImAgentBindingPo.class));

        // 恢复读必须跳出外层 REPEATABLE READ 快照：REQUIRES_NEW + READ_COMMITTED
        ArgumentCaptor<TransactionDefinition> txCaptor = ArgumentCaptor.forClass(TransactionDefinition.class);
        verify(txManager).getTransaction(txCaptor.capture());
        assertEquals(TransactionDefinition.PROPAGATION_REQUIRES_NEW,
                txCaptor.getValue().getPropagationBehavior());
        assertEquals(TransactionDefinition.ISOLATION_READ_COMMITTED,
                txCaptor.getValue().getIsolationLevel());
    }

    @Test
    @DisplayName("openDefault：双线程并发首建，仅一方落库，双方均拿到会话")
    void shouldSucceedForBothThreadsOnConcurrentFirstCreate() throws Exception {
        AtomicBoolean committed = new AtomicBoolean(false);
        ImConversationPo stored = conversation(0L);
        when(conversationMapper.selectOne(any()))
                .thenAnswer(invocation -> committed.get() ? stored : null);
        when(conversationMapper.insert(any(ImConversationPo.class))).thenAnswer(invocation -> {
            if (committed.compareAndSet(false, true)) {
                // 模拟 MyBatis-Plus 主键回填
                invocation.getArgument(0, ImConversationPo.class).setId(CONVERSATION_ID);
                return 1;
            }
            throw new DuplicateKeyException("dup");
        });
        when(memberMapper.selectCount(any())).thenReturn(1L);
        when(bindingMapper.selectCount(any())).thenReturn(1L);
        when(memberMapper.selectOne(any())).thenReturn(null);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<ConversationVO>> futures = new ArrayList<>();
            for (int i = 0; i < 2; i++) {
                futures.add(pool.submit(() -> service.openDefault(USER_ID)));
            }
            for (Future<ConversationVO> future : futures) {
                ConversationVO vo = future.get(10, TimeUnit.SECONDS);
                assertEquals("100", vo.getId());
            }
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    @DisplayName("setGroupBotEnabled：管理员可停用群机器人")
    void shouldToggleGroupBotForAdmin() {
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(groupConversation());
        when(guard.requireMemberRecord(CONVERSATION_ID, USER_ID)).thenReturn(operator("ADMIN"));
        ImAgentBindingPo binding = new ImAgentBindingPo();
        binding.setId(50L);
        when(bindingMapper.selectOne(any())).thenReturn(binding);

        service.setGroupBotEnabled(CONVERSATION_ID, USER_ID, false);

        verify(bindingMapper).update(isNull(), any());
    }

    @Test
    @DisplayName("setGroupBotEnabled：普通成员无权操作")
    void shouldRejectPlainMemberToggle() {
        when(guard.requireMember(CONVERSATION_ID, USER_ID)).thenReturn(groupConversation());
        when(guard.requireMemberRecord(CONVERSATION_ID, USER_ID)).thenReturn(operator("MEMBER"));

        assertThrows(BizException.class, () -> service.setGroupBotEnabled(CONVERSATION_ID, USER_ID, false));
        verify(bindingMapper, never()).update(isNull(), any());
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
        conversation.setOwnerId(USER_ID);
        return conversation;
    }

    /**
     * 构造操作人成员记录。
     *
     * @param role 角色
     * @return 成员实体
     */
    private static ImConversationMemberPo operator(String role) {
        ImConversationMemberPo member = new ImConversationMemberPo();
        member.setConversationId(CONVERSATION_ID);
        member.setUserId(USER_ID);
        member.setMemberType("USER");
        member.setRole(role);
        return member;
    }

    /**
     * 构造既有 BOT 会话。
     *
     * @param lastSeq 最大序号
     * @return 会话实体
     */
    private static ImConversationPo conversation(long lastSeq) {
        ImConversationPo conversation = new ImConversationPo();
        conversation.setId(CONVERSATION_ID);
        conversation.setType("BOT");
        conversation.setTitle("蓝鲸助手");
        conversation.setOwnerId(USER_ID);
        conversation.setLastSeq(lastSeq);
        return conversation;
    }
}
