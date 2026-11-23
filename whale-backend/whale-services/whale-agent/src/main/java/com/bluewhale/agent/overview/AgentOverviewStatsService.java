package com.bluewhale.agent.overview;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.bluewhale.agent.entity.AgentConversation;
import com.bluewhale.agent.entity.AgentKnowledgeDoc;
import com.bluewhale.agent.entity.AgentMessage;
import com.bluewhale.agent.entity.AgentOperation;
import com.bluewhale.agent.mapper.AgentConversationMapper;
import com.bluewhale.agent.mapper.AgentKnowledgeDocMapper;
import com.bluewhale.agent.mapper.AgentMessageMapper;
import com.bluewhale.agent.mapper.AgentOperationMapper;
import com.bluewhale.agent.support.knowledge.KnowledgeConstants;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * 智囊院（AGENT 问策台）统计口径：会话、消息、待人点头、索引失败。
 *
 * <p><b>口径与业务侧同源。</b>"待人点头"取 {@code agent_operation.status = 'PENDING'}，
 * 与 {@code AgentOpsController} 里那排确认令牌是同一张表；"索引失败"取
 * {@code agent_knowledge_doc.index_status = 'FAILED'}，与知识库页面上的状态灯同源。
 * 屏风上的数若与抽屉里的数对不上，值班的人只会怀疑屏风坏了，不会想到"口径不同"。</p>
 *
 * <p><b>近七日不写 GROUP BY。</b>{@code agent_message} 只有会话维度索引，
 * 按天各 count 一次会走七次范围扫描。改成一次 {@code selectList} 只取
 * {@code create_time} 列，回来在内存按日累加：一周的消息行数是有限量，
 * 比七次扫描更好读。</p>
 *
 * <p><b>这里用字符串列名的 {@link QueryWrapper}。</b>
 * {@code LambdaQueryWrapper.select(Entity::getCreateTime)} 在构造时就会去解析实体列缓存，
 * 单测里没有 MyBatis 上下文会直接抛 {@code can not find lambda cache}；
 * 字符串列名在两种环境里都只是拼进 SQL，租户条件仍由插件追加。</p>
 *
 * <p><b>租户 ID 必须显式传入。</b>概览 provider 在独立线程里执行，
 * {@code TenantContext} 为空时租户插件会<b>静默跳过</b>租户条件——屏风上就会出现
 * 全平台的和。传 {@code null} 直接抛：宁可让屏风降级，也不要显示一个错的数。</p>
 *
 * <p>统计只读，不写库：概览被前端按 30s 轮询，任何写操作都会变成"每 30 秒写一次"。</p>
 *
 * @author BlueWhale
 */
@Service
@RequiredArgsConstructor
public class AgentOverviewStatsService {

    /** 趋势窗口（天） */
    static final int TREND_WINDOW_DAYS = 7;

    /** 写操作：等人点头 */
    static final String OPERATION_PENDING = "PENDING";

    /** 写操作：已过期作废 */
    static final String OPERATION_EXPIRED = "EXPIRED";

    private final AgentConversationMapper conversationMapper;

    private final AgentMessageMapper messageMapper;

    private final AgentOperationMapper operationMapper;

    private final AgentKnowledgeDocMapper knowledgeDocMapper;

    /**
     * 取一次统计快照。
     *
     * @param tenantId 租户 ID（必填）
     * @return 统计快照
     */
    public AgentOverviewStats snapshot(Long tenantId) {
        return snapshot(tenantId, LocalDateTime.now());
    }

    /**
     * 取一次统计快照（时间可注入，便于断言"今日"与"近七日"的窗口边界）。
     *
     * @param tenantId 租户 ID（必填）
     * @param now      当前时刻
     * @return 统计快照
     */
    AgentOverviewStats snapshot(Long tenantId, LocalDateTime now) {
        if (tenantId == null) {
            throw new IllegalArgumentException("tenantId is required for agent overview stats");
        }
        LocalDate today = now.toLocalDate();

        long conversationTotal = count(conversationMapper.selectCount(
                new LambdaQueryWrapper<AgentConversation>()));
        long conversationToday = count(conversationMapper.selectCount(
                new LambdaQueryWrapper<AgentConversation>()
                        .ge(AgentConversation::getCreateTime, today.atStartOfDay())));

        long messageTotal = count(messageMapper.selectCount(new LambdaQueryWrapper<AgentMessage>()));
        long messageRecent = count(messageMapper.selectCount(new LambdaQueryWrapper<AgentMessage>()
                .ge(AgentMessage::getCreateTime, today.minusDays(TREND_WINDOW_DAYS - 1L).atStartOfDay())));

        long operationPending = count(operationMapper.selectCount(new LambdaQueryWrapper<AgentOperation>()
                .eq(AgentOperation::getStatus, OPERATION_PENDING)));
        // 过期按 expires_at 卡窗口，不按 update_time：标记过期走的是
        // update(null, wrapper)，没有实体参与，MetaObjectHandler 不会刷新 update_time
        // （它只在带实体的写入里填），按 update_time 数会永远数到 0 且不报错。
        long operationExpiredWeek = count(operationMapper.selectCount(new LambdaQueryWrapper<AgentOperation>()
                .eq(AgentOperation::getStatus, OPERATION_EXPIRED)
                .ge(AgentOperation::getExpiresAt, today.minusDays(TREND_WINDOW_DAYS - 1L).atStartOfDay())));

        long docTotal = count(knowledgeDocMapper.selectCount(new LambdaQueryWrapper<AgentKnowledgeDoc>()));
        long docFailed = count(knowledgeDocMapper.selectCount(new LambdaQueryWrapper<AgentKnowledgeDoc>()
                .eq(AgentKnowledgeDoc::getIndexStatus, KnowledgeConstants.STATUS_FAILED)));

        return new AgentOverviewStats(conversationTotal, conversationToday, messageTotal, messageRecent,
                operationPending, operationExpiredWeek, docTotal, docFailed, recentMessages(today));
    }

    /**
     * 近七日逐日消息数。
     *
     * <p>只取 {@code create_time} 一列：概览不需要正文，把 {@code content} 与
     * {@code citations_json}（可能整篇引用块）一起拉回来只是白占带宽。</p>
     *
     * @param today 今天
     * @return 七天数据，最早的一天在前
     */
    private List<AgentOverviewStats.DailyMessages> recentMessages(LocalDate today) {
        LocalDate from = today.minusDays(TREND_WINDOW_DAYS - 1L);
        List<AgentMessage> rows = messageMapper.selectList(new QueryWrapper<AgentMessage>()
                .select("create_time")
                .ge("create_time", from.atStartOfDay()));
        Map<LocalDate, Long> byDay = new HashMap<>();
        for (AgentMessage row : rows) {
            if (row == null || row.getCreateTime() == null) {
                continue;
            }
            byDay.merge(row.getCreateTime().toLocalDate(), 1L, Long::sum);
        }
        List<AgentOverviewStats.DailyMessages> days = new ArrayList<>(TREND_WINDOW_DAYS);
        for (int back = TREND_WINDOW_DAYS - 1; back >= 0; back--) {
            LocalDate day = today.minusDays(back);
            days.add(new AgentOverviewStats.DailyMessages(day, byDay.getOrDefault(day, 0L)));
        }
        return days;
    }

    /**
     * count 结果兜底：MyBatis-Plus 在无行时可能给 {@code null}。
     *
     * @param value 计数
     * @return 非空计数
     */
    private static long count(Long value) {
        return value == null ? 0L : value;
    }
}
