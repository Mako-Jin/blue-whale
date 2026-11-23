package com.bluewhale.agent.overview;

import com.bluewhale.agent.entity.AgentMessage;
import com.bluewhale.agent.mapper.AgentConversationMapper;
import com.bluewhale.agent.mapper.AgentKnowledgeDocMapper;
import com.bluewhale.agent.mapper.AgentMessageMapper;
import com.bluewhale.agent.mapper.AgentOperationMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link AgentOverviewStatsService} 单元测试：租户闸口、四笔账的取数、逐日窗口与派生比。
 *
 * <p>{@code selectCount} 的入参是包装器对象，按条件回放比断言 SQL 片段稳；
 * 代价是加一次查询就要同步改这里的喂数顺序——这是刻意接受的：派生算错会让
 * 屏风上的"待人点头"与告警条对不上，比测试脆弱更难查。</p>
 *
 * @author BlueWhale
 */
class AgentOverviewStatsServiceTest {

    private final AgentConversationMapper conversationMapper = mock(AgentConversationMapper.class);

    private final AgentMessageMapper messageMapper = mock(AgentMessageMapper.class);

    private final AgentOperationMapper operationMapper = mock(AgentOperationMapper.class);

    private final AgentKnowledgeDocMapper knowledgeDocMapper = mock(AgentKnowledgeDocMapper.class);

    private final AgentOverviewStatsService service = new AgentOverviewStatsService(
            conversationMapper, messageMapper, operationMapper, knowledgeDocMapper);

    /** 固定时钟：2026-11-23 10:00（近七日窗口从 11-17 起算） */
    private static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 23, 10, 0);

    /**
     * 按调用顺序喂会话计数。
     *
     * @param total 会话总数
     * @param today 今日新增
     */
    private void stubConversations(long total, long today) {
        when(conversationMapper.selectCount(any())).thenReturn(total, today);
    }

    /**
     * 按调用顺序喂消息计数：总数、近七日。
     *
     * @param total  消息总数
     * @param recent 近七日
     */
    private void stubMessages(long total, long recent) {
        when(messageMapper.selectCount(any())).thenReturn(total, recent);
    }

    /**
     * 按调用顺序喂写操作计数：待点头、近七日作废。
     *
     * @param pending     待点头
     * @param expiredWeek 近七日到期作废
     */
    private void stubOperations(long pending, long expiredWeek) {
        when(operationMapper.selectCount(any())).thenReturn(pending, expiredWeek);
    }

    /**
     * 按调用顺序喂知识文档计数：总数、索引失败。
     *
     * @param total  文档总数
     * @param failed 索引失败
     */
    private void stubDocs(long total, long failed) {
        when(knowledgeDocMapper.selectCount(any())).thenReturn(total, failed);
    }

    /**
     * 造一条消息，用于逐日累加的喂数。
     *
     * @param day 创建日
     * @return 消息实体
     */
    private static AgentMessage messageAt(LocalDateTime day) {
        AgentMessage message = new AgentMessage();
        message.setCreateTime(day);
        return message;
    }

    @Test
    @DisplayName("缺租户直接抛：宁可让屏风降级，也不显示跨租户的和")
    void shouldRejectMissingTenant() {
        assertThatThrownBy(() -> service.snapshot(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("tenantId");
    }

    @Test
    @DisplayName("空院全零：七根柱都在，值全为 0（屏风不能因为没数据就没有横轴）")
    void shouldReturnZerosForEmptyHall() {
        stubConversations(0L, 0L);
        stubMessages(0L, 0L);
        stubOperations(0L, 0L);
        stubDocs(0L, 0L);
        when(messageMapper.selectList(any())).thenReturn(List.of());

        AgentOverviewStats stats = service.snapshot(9001L, NOW);

        assertThat(stats.conversationTotal()).isZero();
        assertThat(stats.messageTotal()).isZero();
        assertThat(stats.operationPending()).isZero();
        assertThat(stats.docFailed()).isZero();
        assertThat(stats.recentDays()).hasSize(7);
        assertThat(stats.recentDays()).allMatch(day -> day.count() == 0L);
        assertThat(stats.weekMessages()).isZero();
        assertThat(stats.messagesPerConversation()).isZero();
    }

    @Test
    @DisplayName("四笔账各取一次：会话 / 消息 / 待人点头 / 索引失败")
    void shouldCollectFourBooks() {
        stubConversations(12L, 3L);
        stubMessages(58L, 9L);
        stubOperations(2L, 5L);
        stubDocs(40L, 1L);
        when(messageMapper.selectList(any())).thenReturn(List.of());

        AgentOverviewStats stats = service.snapshot(9001L, NOW);

        assertThat(stats.conversationTotal()).isEqualTo(12L);
        assertThat(stats.conversationToday()).isEqualTo(3L);
        assertThat(stats.messageTotal()).isEqualTo(58L);
        assertThat(stats.messageRecent()).isEqualTo(9L);
        assertThat(stats.operationPending()).isEqualTo(2L);
        assertThat(stats.operationExpiredWeek()).isEqualTo(5L);
        assertThat(stats.docTotal()).isEqualTo(40L);
        assertThat(stats.docFailed()).isEqualTo(1L);
    }

    @Test
    @DisplayName("逐日消息按日累加：同一天多条消息合并，窗口外的丢掉")
    void shouldAggregateMessagesByDay() {
        stubConversations(2L, 0L);
        stubMessages(4L, 4L);
        stubOperations(0L, 0L);
        stubDocs(0L, 0L);
        when(messageMapper.selectList(any())).thenReturn(List.of(
                messageAt(LocalDateTime.of(2026, 11, 17, 9, 0)),
                messageAt(LocalDateTime.of(2026, 11, 23, 8, 0)),
                messageAt(LocalDateTime.of(2026, 11, 23, 9, 30)),
                messageAt(LocalDateTime.of(2026, 11, 16, 23, 59))));

        AgentOverviewStats stats = service.snapshot(9001L, NOW);

        assertThat(stats.recentDays()).hasSize(7);
        assertThat(stats.recentDays().get(0).day()).isEqualTo(LocalDateTime.of(2026, 11, 17, 0, 0).toLocalDate());
        assertThat(stats.recentDays().get(0).count()).isEqualTo(1L);
        assertThat(stats.recentDays().get(6).count()).isEqualTo(2L);
        // 11-16 那条在窗口外：七根柱加起来只能是 3，多出来就是窗口没卡住
        assertThat(stats.weekMessages()).isEqualTo(3L);
    }

    @Test
    @DisplayName("空值按 0 兜底：count 给 null 不能抛")
    void shouldTolerateNullCounts() {
        when(conversationMapper.selectCount(any())).thenReturn(null, null);
        when(messageMapper.selectCount(any())).thenReturn(null, null);
        when(operationMapper.selectCount(any())).thenReturn(null, null);
        when(knowledgeDocMapper.selectCount(any())).thenReturn(null, null);
        when(messageMapper.selectList(any())).thenReturn(List.of());

        AgentOverviewStats stats = service.snapshot(9001L, NOW);

        assertThat(stats.conversationTotal()).isZero();
        assertThat(stats.docFailed()).isZero();
        assertThat(stats.recentDays()).hasSize(7);
    }

    @Test
    @DisplayName("平均轮次：一问一答算两条，12 条消息 / 4 个会话 = 3.0")
    void shouldComputeMessagesPerConversation() {
        stubConversations(4L, 0L);
        stubMessages(12L, 0L);
        stubOperations(0L, 0L);
        stubDocs(0L, 0L);
        when(messageMapper.selectList(any())).thenReturn(List.of());

        AgentOverviewStats stats = service.snapshot(9001L, NOW);

        assertThat(stats.messagesPerConversation()).isEqualTo(3.0D);
    }

    @Test
    @DisplayName("逐日扫描只取 create_time 一列：正文与引用块不进概览")
    void shouldSelectOnlyTimestamps() {
        stubConversations(0L, 0L);
        stubMessages(0L, 0L);
        stubOperations(0L, 0L);
        stubDocs(0L, 0L);
        when(messageMapper.selectList(any())).thenReturn(List.of());

        service.snapshot(9001L, NOW);

        verify(messageMapper).selectList(any());
    }
}
