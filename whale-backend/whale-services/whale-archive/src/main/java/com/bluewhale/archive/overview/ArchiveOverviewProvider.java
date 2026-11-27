package com.bluewhale.archive.overview;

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

/**
 * 文库（ARCHIVE 归档司）概览：外城九处第九处——全城的"归档"从这座院子进册。
 *
 * <p><b>这一屏讲什么。</b>文库的价值不在"收了多少"，而在<b>收得干净、查得到、
 * 没有漏账</b>：库存与待整理（归没归完）、近七日归档量（还有没有新的进册）、
 * 同步失败（业务侧办结的事件有没有归上账）。四张牌就是这四件事，
 * 主图是近七日归档量——它掉到 0 而业务还在跑，说明同步链路断了。</p>
 *
 * <p><b>为什么"待整理"要单独一张牌。</b>同步落账只把条目建成 0（待整理），
 * 真正的"归档"要人确认（confirm）。这个数不为零意味着<b>有材料进了院子
 * 却还没上册</b>——台账里查不到档号，业务侧以为归好了，文库这边知道还没有。</p>
 *
 * <p><b>为什么"同步失败"要单独一张牌。</b>失败只写在同步台账里（sync_status=2），
 * 条目根本不会出现——列表里看不到它，重试要等下一轮。它是这座院子里唯一
 * "屏风台账上永远看不见"的账，只能靠概览把它顶出来。</p>
 *
 * <p><b>密级不进牌面。</b>秘密级的阅读要 {@code sys:archive:secret:read}，
 * 本屏只有一个权限码；把"秘密 N 份"挂在浏览权限的屏风上，等于把读裁剪绕了过去。
 * 密级分布在 2D 的统计接口里，那里有自己的权限判断。</p>
 *
 * <p><b>取不到数就让它抛。</b>这里不 catch、不返回 0：库连不上与"真的没有档案"
 * 长得一模一样。SDK 会把异常降级成 stale/degraded，屏风上写"未接通"。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ArchiveOverviewProvider implements OverviewProvider {

    /** 服务一级前缀，与网关路由一致 */
    private static final String SERVICE = "archive";

    /** 城内节点 key（文库），与 {@code city-layout.json} 对齐 */
    private static final String NODE_KEY = "wenku-stage";

    /** 权限码：档案条目列表（2D 台账与本屏共用） */
    private static final String LIST_PERMISSION = "sys:archive:item:list";

    /** 归档台账（平台统一分页口径 current/size） */
    private static final String ITEM_PAGE_PATH = "/archive/v1/item/page";

    /** 柱图横轴口径：月-日 */
    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("MM-dd");

    /** 文库统计口径 */
    private final ArchiveOverviewStatsService statsService;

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
        return "文库";
    }

    @Override
    public String subtitle() {
        return "归档与销毁";
    }

    @Override
    public String permissionCode() {
        return LIST_PERMISSION;
    }

    @Override
    public OverviewSnapshot build(OverviewContext context) {
        ArchiveOverviewStats stats = statsService.snapshot(context == null ? null : context.tenantId());
        Overviews.Builder builder = Overviews.builder(SERVICE, NODE_KEY, title())
                .subtitle(subtitle() + " · 台账 · 同步 · 销毁")
                .note("scope", "口径：待整理取 item_status=0（同步只落账、上册要人确认）；"
                        + "同步失败取 sync_status=2，这类源事件根本没有条目、台账里看不见；"
                        + "密级分布不进概览（秘密的阅读要单独的权限码）");
        appendKpis(builder, stats);
        appendTrendChart(builder, stats);
        appendLinks(builder);
        appendAlerts(builder, stats);
        return builder.build();
    }

    /**
     * 四张牌：库存、待整理、近七日归档、同步失败。
     *
     * <p>库存与归档量是灰灯的存量牌；待整理与同步失败是欠账牌，
     * 有数就黄、清零才绿。</p>
     *
     * @param builder 组装器
     * @param stats   统计快照
     */
    private static void appendKpis(Overviews.Builder builder, ArchiveOverviewStats stats) {
        builder.kpi(Overviews.count("items", "库存条目", stats.itemTotal(),
                        OverviewTone.FLAT, itemHint(stats)))
                .kpi(Overviews.count("pending", "待整理", stats.itemPending(),
                        warnIfPositive(stats.itemPending()), pendingHint(stats)))
                .kpi(Overviews.count("archived-7d", "近七日归档", stats.archivedRecent(),
                        OverviewTone.FLAT, archivedHint(stats)))
                .kpi(Overviews.count("sync-failed", "同步失败", stats.syncFailed(),
                        warnIfPositive(stats.syncFailed()), syncHint(stats)));
    }

    /**
     * 库存的提示语：三态各占多少一眼分清。
     *
     * @param stats 统计快照
     * @return 提示语
     */
    private static String itemHint(ArchiveOverviewStats stats) {
        if (stats.itemTotal() <= 0) {
            return "还没有档案进册";
        }
        return "在册 " + stats.itemArchived() + " · 销毁 " + stats.itemDestroyed();
    }

    /**
     * 待整理的提示语：说清"差的是哪一步"。
     *
     * @param stats 统计快照
     * @return 提示语
     */
    private static String pendingHint(ArchiveOverviewStats stats) {
        if (stats.itemPending() <= 0) {
            return "全部上册";
        }
        return "进院未上册 " + stats.itemPending();
    }

    /**
     * 归档量的提示语：今日有没有新账。
     *
     * @param stats 统计快照
     * @return 提示语
     */
    private static String archivedHint(ArchiveOverviewStats stats) {
        if (stats.archivedRecent() <= 0) {
            return "七日无新归档";
        }
        return stats.archivedToday() > 0 ? "今日 +" + stats.archivedToday() : "今日暂无";
    }

    /**
     * 同步失败的提示语：重试在等下一轮，不会自己好。
     *
     * @param stats 统计快照
     * @return 提示语
     */
    private static String syncHint(ArchiveOverviewStats stats) {
        if (stats.syncFailed() <= 0) {
            return "同步账全通";
        }
        return "等下一轮重试 " + stats.syncFailed();
    }

    /**
     * 欠账牌的语气：有数就黄、清零才绿。
     *
     * @param count 欠账数
     * @return 语气
     */
    private static OverviewTone warnIfPositive(long count) {
        return count > 0 ? OverviewTone.WARN : OverviewTone.GOOD;
    }

    /**
     * 近七日归档量：这座院子还接不接新账。
     *
     * <p><b>为什么按 {@code archived_at} 而不是 {@code create_time}。</b>
     * 待整理条目的 create_time 只说明"材料什么时候进的院"，归档量要回答
     * "什么时候上的册"——业务侧关心的是后者：它掉到 0 而业务还在跑，
     * 说明同步链路断了。</p>
     *
     * @param builder 组装器
     * @param stats   统计快照
     */
    private static void appendTrendChart(Overviews.Builder builder, ArchiveOverviewStats stats) {
        List<String> categories = stats.recentDates().stream()
                .map(day -> day.format(DAY_LABEL))
                .toList();
        builder.chart(Overviews.chart("archive-trend", "近七日归档量", "bar", OverviewFormat.COUNT,
                categories, new OverviewSeries("归档数", stats.recentCounts().stream()
                        .map(v -> (double) v).toList())));
    }

    /**
     * 入口：归档台账。
     *
     * <p>文库只有一张真实账（条目台账）：门类树与规则是配置，同步是运维动作，
     * 都不挂到城内屏风上。单入口与观星台同一理由。</p>
     *
     * @param builder 组装器
     */
    private static void appendLinks(Overviews.Builder builder) {
        builder.link(Overviews.link("archive-items", "归档台账", ITEM_PAGE_PATH, LIST_PERMISSION));
    }

    /**
     * 告警条：待整理 → 同步失败 → 空库 → 七日无归档。
     *
     * <p>顺序按"会不会丢账"排：待整理是暂态（确认一次就好），同步失败是
     * 永远不会自己好的账（源事件没进来、条目根本不存在），所以它排在后面
     * 但语气一样重。空库与清静用 INFO 的中性语气：院子空不等于出了故障。</p>
     *
     * @param builder 组装器
     * @param stats   统计快照
     */
    private static void appendAlerts(Overviews.Builder builder, ArchiveOverviewStats stats) {
        if (stats.itemPending() > 0) {
            builder.alert(OverviewAlertLevel.WARNING, "pending-shelving", "有 " + stats.itemPending()
                    + " 份条目待整理：材料已进院但还没上册，台账里查不到档号", null);
        }
        if (stats.syncFailed() > 0) {
            builder.alert(OverviewAlertLevel.WARNING, "sync-failed", "有 " + stats.syncFailed()
                    + " 条同步失败：源事件没有归上账，条目根本不会出现，重试要等下一轮", null);
        }
        if (stats.itemTotal() <= 0) {
            builder.alert(OverviewAlertLevel.INFO, "empty", "文库还空着：一份档案都还没有", null);
        } else if (stats.archivedRecent() <= 0) {
            builder.alert(OverviewAlertLevel.INFO, "idle", "近七日没有新归档进册", null);
        }
    }
}
