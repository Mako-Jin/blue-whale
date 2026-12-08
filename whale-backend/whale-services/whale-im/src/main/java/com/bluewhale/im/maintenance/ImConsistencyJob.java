package com.bluewhale.im.maintenance;

import com.bluewhale.common.jobschedule.ScheduledJob;
import com.bluewhale.im.mapper.ImConversationMapper;
import com.bluewhale.im.mapper.ImConversationMemberMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * IM 数据一致性巡检任务。
 *
 * <p>发送链路的 {@code touchConversation}、{@code markSenderRead} 是两条独立 update，
 * 中间进程崩溃或事务边界处理不当都会留下「会话游标 / 最后一条消息 / 已读游标」
 * 三者不一致的数据。这些不一致不会让接口报错，只会让会话列表显示错位的未读数或
 * 打开会话时最后一条消息为空，因此需要一个旁路巡检把它们捞出来。</p>
 *
 * <p><b>只读告警，不自动修复</b>：跨租户批量修数据风险远大于收益（改错一条就是
 * 串租户），这里只输出可定位到会话/用户/租户的告警日志，由人工或运维脚本处置。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class ImConsistencyJob {

    /** 单类问题单次最多输出的明细行数 */
    private static final int DETAIL_LIMIT = 200;

    private final ImConversationMapper conversationMapper;

    private final ImConversationMemberMapper memberMapper;

    private final boolean enabled;

    /**
     * 构造巡检任务。
     *
     * @param conversationMapper 会话 Mapper
     * @param memberMapper       成员 Mapper
     * @param enabled            是否启用（关闭后任务空转返回 skipped）
     */
    public ImConsistencyJob(ImConversationMapper conversationMapper,
                            ImConversationMemberMapper memberMapper,
                            @Value("${whale.im.consistency.enabled:true}") boolean enabled) {
        this.conversationMapper = conversationMapper;
        this.memberMapper = memberMapper;
        this.enabled = enabled;
    }

    /**
     * 执行一次一致性巡检。
     *
     * @return 执行摘要（三类问题的命中数）
     */
    @ScheduledJob(code = "im.consistency.inspect",
            cron = "${whale.im.consistency.cron:0 0 3 * * ?}",
            timeoutSeconds = 120)
    public String inspect() {
        if (!enabled) {
            return "skipped: im consistency disabled";
        }
        int seqDrift = inspectSeqDrift();
        int brokenLast = inspectBrokenLastMessage();
        int cursorOverflow = inspectCursorOverflow();
        if (seqDrift + brokenLast + cursorOverflow > 0) {
            log.warn("IM 一致性巡检发现异常: seqDrift={}, brokenLastMessage={}, cursorOverflow={}",
                    seqDrift, brokenLast, cursorOverflow);
        }
        return "seqDrift=" + seqDrift + ", brokenLastMessage=" + brokenLast
                + ", cursorOverflow=" + cursorOverflow;
    }

    /**
     * 巡检会话 {@code last_seq} 与消息表最大序号是否一致。
     *
     * @return 不一致会话数
     */
    private int inspectSeqDrift() {
        try {
            List<Map<String, Object>> rows = conversationMapper.selectSeqDrift(DETAIL_LIMIT);
            for (Map<String, Object> row : rows) {
                log.warn("会话序号漂移: tenantId={}, conversationId={}, lastSeq={}, maxSeq={}",
                        row.get("tenantId"), row.get("conversationId"),
                        row.get("lastSeq"), row.get("maxSeq"));
            }
            return rows.size();
        } catch (RuntimeException e) {
            log.warn("会话序号漂移巡检失败（本轮跳过）", e);
            return 0;
        }
    }

    /**
     * 巡检 {@code last_message_id} 是否指向已不存在的消息。
     *
     * @return 断链会话数
     */
    private int inspectBrokenLastMessage() {
        try {
            List<Map<String, Object>> rows = conversationMapper.selectBrokenLastMessage(DETAIL_LIMIT);
            for (Map<String, Object> row : rows) {
                log.warn("会话最后消息断链: tenantId={}, conversationId={}, lastMessageId={}",
                        row.get("tenantId"), row.get("conversationId"), row.get("lastMessageId"));
            }
            return rows.size();
        } catch (RuntimeException e) {
            log.warn("会话最后消息巡检失败（本轮跳过）", e);
            return 0;
        }
    }

    /**
     * 巡检成员已读游标是否越过会话最新序号。
     *
     * @return 越界成员记录数
     */
    private int inspectCursorOverflow() {
        try {
            List<Map<String, Object>> rows = memberMapper.selectCursorOverflow(DETAIL_LIMIT);
            for (Map<String, Object> row : rows) {
                log.warn("已读游标越界: tenantId={}, conversationId={}, userId={}, lastReadSeq={}, lastSeq={}",
                        row.get("tenantId"), row.get("conversationId"), row.get("userId"),
                        row.get("lastReadSeq"), row.get("lastSeq"));
            }
            return rows.size();
        } catch (RuntimeException e) {
            log.warn("已读游标巡检失败（本轮跳过）", e);
            return 0;
        }
    }
}
