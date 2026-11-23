package com.bluewhale.agent.overview;

import java.time.LocalDate;
import java.util.List;

/**
 * 智囊院（AGENT 问策台）一次统计快照。
 *
 * <p>四笔账各占一张牌：会话（问过多少次）、消息（一问一答算两条）、
 * 待人点头（写操作在等确认）、索引失败（文档没进知识库）。柱图另用一份数据：
 * <b>近七日消息量</b>。</p>
 *
 * <p><b>为什么主图是消息量而不是会话数。</b>会话是台账：开过一次就在那儿，
 * 再也没人说话它也不会少。消息按天落，七根柱子一起塌下去，才说明这座院子
 * 已经没人来问策了。会话数与消息数的比值还能顺带回答"问得深不深"——
 * 平均两三条就结束的会话，多半是没问出结果。</p>
 *
 * <p><b>为什么单列"待人点头"。</b>智囊可以读全城的数据，但写操作必须由人点头：
 * 每次发起都生成一个一次性令牌（{@code agent_operation}）并带过期时间。
 * 这个数不为零意味着<b>有人点了操作却走开了</b>——操作不会执行，也不会有人
 * 在页面上被红点提醒。它是这座院子里唯一"卡在中间态"的账。</p>
 *
 * <p><b>为什么单列"索引失败"。</b>文档索引失败不会让任何页面报错：上传成功、
 * 列表里在、状态写着 FAILED，只是问答永远检索不到它。知识库越大，
 * 这个数越容易被忽略，而它恰好决定了"答不出来"是不是故意的。</p>
 *
 * @param conversationTotal     会话总数（未删除）
 * @param conversationToday     今日新增会话数
 * @param messageTotal          消息总数（user + assistant）
 * @param messageRecent         近七日消息数
 * @param operationPending      待人点头的写操作数（status=PENDING）
 * @param operationExpiredWeek  近七日到期作废的确认请求数（status=EXPIRED，按 expires_at 卡窗口）
 * @param docTotal              知识文档总数（未删除）
 * @param docFailed             索引失败的文档数（index_status=FAILED）
 * @param recentDays            近七日消息量，按日期升序（最早在前，今天最后）
 * @author BlueWhale
 */
public record AgentOverviewStats(
        long conversationTotal,
        long conversationToday,
        long messageTotal,
        long messageRecent,
        long operationPending,
        long operationExpiredWeek,
        long docTotal,
        long docFailed,
        List<DailyMessages> recentDays) {

    /**
     * 近七日中的一天。
     *
     * @param day   日期
     * @param count 当日消息条数
     */
    public record DailyMessages(LocalDate day, long count) {
    }

    /**
     * 近七日消息合计。
     *
     * @return 七日内落下的消息条数
     */
    public long weekMessages() {
        return recentDays.stream().mapToLong(DailyMessages::count).sum();
    }

    /**
     * 会话平均轮次：一条 user + 一条 assistant 算一轮。
     *
     * <p>会话为 0 时返回 0，不做除零兜底成 1——"一次都没问过"不该显示成"平均 1 轮"。</p>
     *
     * @return 平均每个会话的消息条数
     */
    public double messagesPerConversation() {
        if (conversationTotal <= 0) {
            return 0D;
        }
        return (double) messageTotal / (double) conversationTotal;
    }
}
