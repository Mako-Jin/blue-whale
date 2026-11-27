package com.bluewhale.agent.overview;

import com.bluewhale.overview.OverviewContext;
import com.bluewhale.overview.OverviewProvider;
import com.bluewhale.overview.model.OverviewAlertLevel;
import com.bluewhale.overview.model.OverviewFormat;
import com.bluewhale.overview.model.OverviewSeries;
import com.bluewhale.overview.model.OverviewSnapshot;
import com.bluewhale.overview.model.OverviewTone;
import com.bluewhale.overview.support.Overviews;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/**
 * 智囊院（AGENT 问策台）概览：外城九处第八处——全城的"问策"从这里听。
 *
 * <p><b>这一屏讲什么。</b>智能体的价值不在"接了几个模型"，而在<b>问得出、也敢动手</b>：
 * 有人来问吗（会话与消息）、问到需要动手时有没有卡住（待人点头）、
 * 知识库里的东西真的进得去吗（索引失败）。四张牌就是这四件事，
 * 主图是近七日消息量——它掉到 0，说明这座院子已经没人来了。</p>
 *
 * <p><b>为什么"待人点头"要单独一张牌。</b>智囊能读全城数据，但写操作必须由人确认：
 * 每次发起生成一个带过期时间的一次性令牌。这个数不为零意味着<b>有人点了操作却走开了</b>
 * ——操作不会执行，页面上也不会有红点提醒。它是这座院子里唯一会"静悄悄地卡住"的账。</p>
 *
 * <p><b>为什么"索引失败"要单独一张牌。</b>失败不会让任何页面报错：上传成功、列表里在、
 * 状态写着 FAILED，只是问答永远检索不到它。知识库越大这个数越容易被忽略，
 * 而它恰好决定了"答不出来"是模型不行还是资料根本没进去。</p>
 *
 * <p><b>一院两司：侧堂的入口挂在主殿的屏上。</b>智囊院是 agent（问策）与 assistant
 * （谋士）两司共用的院子，城内只有一座殿、一块屏。屏上第二个入口指向助手名册
 * （{@code /assistant/v1/definitions/page}），权限码也是助手侧的 `sys:assistant:define`——
 * 没这个权限的人看到的是一个禁用标签，而不是一个点了报 403 的按钮。</p>
 *
 * <p><b>取不到数就让它抛。</b>这里不 catch、不返回 0：库连不上与"真的没人提问"
 * 长得一模一样。SDK 会把异常降级成 stale/degraded，屏风上写"未接通"。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class AgentOverviewProvider implements OverviewProvider {

    /** 服务一级前缀，与网关路由一致 */
    private static final String SERVICE = "agent";

    /** 城内节点 key（智囊院），与 {@code city-layout.json} 对齐 */
    private static final String NODE_KEY = "zhinang-stage";

    /** 权限码：智能体对话（本屏主视图与问策会话共用） */
    private static final String CHAT_PERMISSION = "sys:agent:chat";

    /** 侧堂权限码：助手定义（谋士名册由 assistant 服务提供） */
    private static final String DEFINE_PERMISSION = "sys:assistant:define";

    /** 问策会话台账（平台统一分页口径 current/size） */
    private static final String CONVERSATION_PAGE_PATH = "/agent/v1/conversation/page";

    /** 谋士名册（assistant 服务的定义台账） */
    private static final String DEFINITION_PAGE_PATH = "/assistant/v1/definitions/page";

    /** 柱图横轴口径：月-日 */
    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("MM-dd");

    /** 智囊院统计口径 */
    private final AgentOverviewStatsService statsService;

    @Override
    public String service() {
        return SERVICE;
    }

    @Override
    public String nodeKey() {
        return NODE_KEY;
    }

    @Override
    public String title() {
        return "智囊院";
    }

    @Override
    public String subtitle() {
        return "问策与谋士";
    }

    @Override
    public String permissionCode() {
        return CHAT_PERMISSION;
    }

    @Override
    public OverviewSnapshot build(OverviewContext context) {
        AgentOverviewStats stats = statsService.snapshot(context == null ? null : context.tenantId());
        Overviews.Builder builder = Overviews.builder(SERVICE, NODE_KEY, title())
                .subtitle(subtitle() + " · 会话 · 点头 · 索引")
                .note("scope", "口径：待人点头取 agent_operation.status=PENDING（过期令牌不会自动执行）；"
                        + "索引失败取 index_status=FAILED，这类文档检索不到但列表里看着正常");
        appendKpis(builder, stats);
        appendTrendChart(builder, stats);
        appendLinks(builder);
        appendAlerts(builder, stats);
        return builder.build();
    }

    /**
     * 四张牌：会话、消息、待人点头、索引失败。
     *
     * <p>"待人点头"与"索引失败"带语气，前两张只给灰灯：会话少说明院子冷清，
     * 不是坏事；卡住的确认与失败的索引进不了明天，才是坏事。</p>
     *
     * @param builder 组装器
     * @param stats   统计快照
     */
    private static void appendKpis(Overviews.Builder builder, AgentOverviewStats stats) {
        builder.kpi(Overviews.count("conversations", "问策会话", stats.conversationTotal(),
                        OverviewTone.FLAT, conversationHint(stats)))
                .kpi(Overviews.count("messages", "问答消息", stats.messageTotal(), OverviewTone.FLAT,
                        messageHint(stats)))
                .kpi(Overviews.count("approvals", "待人点头", stats.operationPending(),
                        approvalTone(stats), approvalHint(stats)))
                .kpi(Overviews.count("index-failed", "索引失败", stats.docFailed(),
                        stats.docFailed() > 0 ? OverviewTone.BAD : OverviewTone.GOOD,
                        indexHint(stats)));
    }

    /**
     * 会话的提示语：今天有没有人来。
     *
     * @param stats 统计快照
     * @return 提示语
     */
    private static String conversationHint(AgentOverviewStats stats) {
        if (stats.conversationTotal() <= 0) {
            return "还没有人来问";
        }
        return stats.conversationToday() > 0 ? "今日 +" + stats.conversationToday() : "今日无人来问";
    }

    /**
     * 消息的提示语：顺带给出平均轮次，冷清与"问两句就走"能分开。
     *
     * @param stats 统计快照
     * @return 提示语
     */
    private static String messageHint(AgentOverviewStats stats) {
        if (stats.messageTotal() <= 0) {
            return "还没有对话";
        }
        String perTalk = String.format(Locale.ROOT, "平均 %.1f 条/会话", stats.messagesPerConversation());
        return stats.messageRecent() > 0 ? perTalk + " · 近七日 " + stats.messageRecent() : perTalk;
    }

    /**
     * 待人点头的语气：有卡住的就黄，近七日还有作废过的也黄，全清才绿。
     *
     * @param stats 统计快照
     * @return 语气
     */
    private static OverviewTone approvalTone(AgentOverviewStats stats) {
        if (stats.operationPending() > 0) {
            return OverviewTone.WARN;
        }
        return stats.operationExpiredWeek() > 0 ? OverviewTone.WARN : OverviewTone.GOOD;
    }

    /**
     * 待人点头的提示语：牌面只有一行，先说卡住的那一档。
     *
     * @param stats 统计快照
     * @return 提示语
     */
    private static String approvalHint(AgentOverviewStats stats) {
        if (stats.operationPending() > 0) {
            return "卡住 " + stats.operationPending();
        }
        if (stats.operationExpiredWeek() > 0) {
            return "近七日作废 " + stats.operationExpiredWeek();
        }
        return "没有待办";
    }

    /**
     * 索引失败的提示语：分母要一起给，否则"失败 1 份"看不出严重程度。
     *
     * @param stats 统计快照
     * @return 提示语
     */
    private static String indexHint(AgentOverviewStats stats) {
        if (stats.docTotal() <= 0) {
            return "知识库还空着";
        }
        if (stats.docFailed() <= 0) {
            return "共 " + stats.docTotal() + " 份，全部可检索";
        }
        return "共 " + stats.docTotal() + " 份，这些检索不到";
    }

    /**
     * 近七日消息量：这座院子还热不热闹。
     *
     * <p><b>为什么是消息而不是会话。</b>会话是存量，画成按天分布只说明"哪天开过"；
     * 消息按天落，能回答"从哪天起没人来了"。一问一答算两条，所以柱子高度天然是
     * 会话数的两倍左右——屏风上不必解释这个比例，看趋势就够了。</p>
     *
     * @param builder 组装器
     * @param stats   统计快照
     */
    private static void appendTrendChart(Overviews.Builder builder, AgentOverviewStats stats) {
        List<String> categories = stats.recentDays().stream()
                .map(day -> day.day().format(DAY_LABEL))
                .toList();
        List<Double> values = stats.recentDays().stream()
                .map(day -> (double) day.count())
                .toList();
        builder.chart(Overviews.chart("message-trend", "近七日消息", "bar", OverviewFormat.COUNT,
                categories, new OverviewSeries("消息数", values)));
    }

    /**
     * 两个入口：主殿的问策会话，侧堂的谋士名册。
     *
     * <p>侧堂入口由主殿代挂：城内只有一块屏，一院两司只能共用一屏。
     * 权限码取助手侧自己的码，缺权限时渲染器会把它画成禁用标签——
     * 这比让它点下去弹 403 更早地把话说清楚。</p>
     *
     * @param builder 组装器
     */
    private static void appendLinks(Overviews.Builder builder) {
        builder.link(Overviews.link("agent-conversations", "问策会话", CONVERSATION_PAGE_PATH, CHAT_PERMISSION))
                .link(Overviews.link("asst-definitions", "谋士名册", DEFINITION_PAGE_PATH, DEFINE_PERMISSION));
    }

    /**
     * 告警条：待人点头 → 作废 → 索引失败 → 空院 → 近七日安静。
     *
     * <p>顺序按"会不会卡住明天的事"排：卡着的写操作最前，因为它有一小时的过期钟；
     * 索引失败排在后面——它不会自己好，但也不会立刻坏事。近七日无人提问只报 INFO，
     * 而且用中性语气：院子清静不等于出了故障。</p>
     *
     * @param builder 组装器
     * @param stats   统计快照
     */
    private static void appendAlerts(Overviews.Builder builder, AgentOverviewStats stats) {
        if (stats.operationPending() > 0) {
            builder.alert(OverviewAlertLevel.WARNING, "approvals-pending", "有 " + stats.operationPending()
                    + " 个写操作卡在等人点头，令牌过期就作废、不会自动执行", null);
        }
        if (stats.operationExpiredWeek() > 0) {
            builder.alert(OverviewAlertLevel.INFO, "approvals-expired", "近七日有 " + stats.operationExpiredWeek()
                    + " 个确认请求到期作废，对应的操作没有执行", null);
        }
        if (stats.docFailed() > 0) {
            builder.alert(OverviewAlertLevel.WARNING, "doc-index-failed", "有 " + stats.docFailed()
                    + " 份文档索引失败，问答里检索不到它们（列表里看着是正常的）", null);
        }
        if (stats.conversationTotal() <= 0) {
            builder.alert(OverviewAlertLevel.INFO, "empty", "智囊院还空着：一次问策都还没有", null);
        } else if (stats.weekMessages() <= 0) {
            builder.alert(OverviewAlertLevel.INFO, "idle", "近七日没有人来问策，院里很清静", null);
        }
    }
}
