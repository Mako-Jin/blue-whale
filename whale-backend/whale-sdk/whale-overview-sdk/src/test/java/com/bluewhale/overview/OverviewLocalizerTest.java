package com.bluewhale.overview;

import com.bluewhale.overview.model.OverviewAlertLevel;
import com.bluewhale.overview.model.OverviewFormat;
import com.bluewhale.overview.model.OverviewLink;
import com.bluewhale.overview.model.OverviewSeries;
import com.bluewhale.overview.model.OverviewSnapshot;
import com.bluewhale.overview.model.OverviewTone;
import com.bluewhale.overview.support.Overviews;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Locale;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 概览出口本地化测试：只按语义键翻译，中文原文仅作值兜底。
 *
 * <p>P3b 删掉「中文原文即键」的回退路径后，这里的断言全部走
 * {@code overview.<service>.<node>.<域>.<条目 key>.<字段>}：未键化的文案原样保留中文，
 * 不会再被"碰巧同文"的全局词条翻成英文。</p>
 *
 * @author BlueWhale
 */
class OverviewLocalizerTest {

    /**
     * 造一支户部快照：标题、副标题、KPI 都取真实 provider 文案。
     *
     * @return 快照
     */
    private OverviewSnapshot snapshot() {
        return Overviews.builder("erp", "hubu-hall", "户部")
                .subtitle("经营驾驶舱 · 09-01")
                .kpi(Overviews.count("orders", "订单", 12, OverviewTone.FLAT, null))
                .alert(OverviewAlertLevel.WARNING, "3 单已收款未发货", 3)
                .note("权限码集合 2")
                .build();
    }

    @Test
    @DisplayName("中文请求直接返回原对象，零拷贝零行为变化")
    void shouldReturnSameObjectForChinese() {
        OverviewSnapshot source = snapshot();

        assertThat(OverviewLocalizer.localize(source, Locale.SIMPLIFIED_CHINESE)).isSameAs(source);
        assertThat(OverviewLocalizer.localize(source, Locale.CHINESE)).isSameAs(source);
        assertThat(OverviewLocalizer.localize(source, null)).isSameAs(source);
    }

    @Test
    @DisplayName("英文请求按语义键翻译 title / subtitle / KPI label")
    void shouldLocalizeStaticLabels() {
        OverviewSnapshot result = OverviewLocalizer.localize(snapshot(), Locale.US);

        assertThat(result.title()).isEqualTo("Ministry of Revenue");
        assertThat(result.subtitle()).isEqualTo("Business Cockpit · 09-01");
        assertThat(result.kpis().get(0).label()).isEqualTo("Orders");
    }

    @Test
    @DisplayName("图表标题/横轴/序列名与入口文案按位置绑定的语义键翻译")
    void shouldLocalizeChartAndLinkByPositionKey() {
        OverviewSnapshot source = Overviews.builder("mall", "shibosi-hall", "市舶司")
                .chart(Overviews.chart("order-status", "订单状态分布", "bar", OverviewFormat.COUNT,
                        List.of("待支付", "待发货"), new OverviewSeries("订单数", List.of(12d, 3d))))
                .link(new OverviewLink("orders", "订单台账", "/mall/orders", null))
                .build();

        OverviewSnapshot result = OverviewLocalizer.localize(source, Locale.US);

        assertThat(result.charts().get(0).title()).isEqualTo("Order Status");
        assertThat(result.charts().get(0).categories()).containsExactly("Pending Payment", "To Ship");
        assertThat(result.charts().get(0).series().get(0).name()).isEqualTo("Orders");
        assertThat(result.links().get(0).label()).isEqualTo("Order Register");
    }

    @Test
    @DisplayName("没有语义键的文案原样保留中文，不再靠中文原文撞词条")
    void shouldKeepUntranslatedText() {
        OverviewSnapshot result = OverviewLocalizer.localize(snapshot(), Locale.US);

        assertThat(result.alerts().get(0).text()).isEqualTo("3 单已收款未发货");
        assertThat(result.notes()).containsExactly("权限码集合 2");
    }

    @Test
    @DisplayName("本地化不改原快照：缓存里仍是可复用的中文原文")
    void shouldNotMutateOriginalSnapshot() {
        OverviewSnapshot source = snapshot();

        OverviewLocalizer.localize(source, Locale.US);

        assertThat(source.title()).isEqualTo("户部");
        assertThat(source.kpis().get(0).label()).isEqualTo("订单");
        assertThat(source.subtitle()).isEqualTo("经营驾驶舱 · 09-01");
    }

    @Test
    @DisplayName("纯文案工具方法：命中语义键翻译、未命中回落、中文短路、空值安全")
    void shouldResolveText() {
        assertThat(OverviewLocalizer.text("overview.crm.libu-ritual-hall.title", "礼部", Locale.US))
                .isEqualTo("Ministry of Rites");
        assertThat(OverviewLocalizer.text(null, "礼部", Locale.US)).isEqualTo("礼部");
        assertThat(OverviewLocalizer.text("overview.crm.libu-ritual-hall.title", "礼部",
                Locale.SIMPLIFIED_CHINESE)).isEqualTo("礼部");
        assertThat(OverviewLocalizer.text("overview.crm.libu-ritual-hall.title", null, Locale.US)).isNull();
    }

    @Test
    @DisplayName("英文翻译必须与中文不同（负向验证：翻译未落地时失败）")
    void shouldHaveRealEnglishTranslation() {
        OverviewSnapshot source = snapshot();

        assertThat(OverviewLocalizer.localize(source, Locale.US).title()).isNotEqualTo(source.title());
    }

    @Test
    @DisplayName("note/hint 静态口径文案按语义键翻译（含 = 号的模板也要命中）")
    void shouldLocalizeStaticNotesAndHints() {
        assertThat(OverviewLocalizer.text("overview.audit.qiju-hall.kpi.failed.hint",
                "近 24h · biz_status=0", Locale.US)).isEqualTo("Last 24h - biz_status=0");
        assertThat(OverviewLocalizer.text("overview.file.cangshu-hall.kpi.today.hint",
                "按根文件计", Locale.US)).isEqualTo("Counted by root file");

        OverviewSnapshot localized = OverviewLocalizer.localize(
                Overviews.builder("audit", "qiju-hall", "御史台")
                        .note("tenant-missing", "未识别租户上下文，仅展示空口径（请从网关携带租户头访问）")
                        .build(),
                Locale.US);
        assertThat(localized.notes()).containsExactly("No tenant context recognized; "
                + "showing empty figures only (please access with the tenant header from the gateway)");
    }

    @Test
    @DisplayName("静态告警文本按语义键翻译，无键的动态句回落中文")
    void shouldLocalizeStaticAlertText() {
        assertThat(OverviewLocalizer.text("overview.music.yuefang-stage.alert.empty",
                "乐坊还是空的：曲库一支曲子都没有", Locale.US))
                .isEqualTo("The music hall is empty: not a single track in the library");
        assertThat(OverviewLocalizer.text("overview.contract.mengfu-hall.alert.empty",
                "还没有登记合同，盟府暂时无账可理", Locale.US))
                .isEqualTo("No contracts registered; the alliance office has no accounts to handle");
        // 与模板不匹配的动态句须回落中文原文，不能出现半截英文
        assertThat(OverviewLocalizer.text("overview.contract.mengfu-hall.alert.expiring",
                "3 单已收款未发货", Locale.US)).isEqualTo("3 单已收款未发货");
    }

    @Test
    @DisplayName("动态文案按同键中文模板反解参数，再按请求语言渲染")
    void shouldLocalizeDynamicText() {
        assertThat(OverviewLocalizer.text("overview.pm.yingzao-bureau.alert.overdue-work-items",
                "有 3 件工作项拖过期限仍未完成，调度要介入", Locale.US))
                .isEqualTo("3 work items are overdue and still open; scheduling must intervene");
        assertThat(OverviewLocalizer.text("overview.contract.mengfu-hall.alert.expiring",
                "有 2 份合同 30 天内到期，续签要提前谈", Locale.US))
                .isEqualTo("2 contracts expire within 30 days; negotiate renewals early");
        assertThat(OverviewLocalizer.text("overview.pm.yingzao-bureau.alert.overdue-work-items",
                "有 3 件工作项拖过期限仍未完成，调度要介入", Locale.SIMPLIFIED_CHINESE))
                .isEqualTo("有 3 件工作项拖过期限仍未完成，调度要介入");
    }

    @Test
    @DisplayName("多参数动态文案按占位顺序替换，英文模板可重排占位")
    void shouldLocalizeDynamicTextWithMultipleSlots() {
        assertThat(OverviewLocalizer.text("overview.job.shichen-hall.alert.failed-count",
                "今日任务失败 2 次，涉及 5 个任务", Locale.US))
                .isEqualTo("2 task failures today, involving 5 tasks");
        assertThat(OverviewLocalizer.text("overview.workflow.zhengshi-hall.alert.tasks-overdue",
                "待办超时 1234 个，最久已超时 12 小时", Locale.US))
                .isEqualTo("1234 overdue to-dos, the oldest by 12 hours");
        // 中文模板是「近 {0} 日 {1} 条」，英文模板按语义重排成「{1} in the last {0} days」
        assertThat(OverviewLocalizer.text("overview.form.kaogong-hall.kpi.submits.hint",
                "近 7 日 42 条", Locale.US)).isEqualTo("42 in the last 7 days");
    }

    @Test
    @DisplayName("每个语义键只认自己的模板：同形文案互不抢匹配")
    void shouldMatchPerKeyTemplateOnly() {
        assertThat(OverviewLocalizer.text("overview.lms.xingtan-hall.kpi.learners.hint",
                "已开始学 8 人", Locale.US)).isEqualTo("8 people have started learning");
        assertThat(OverviewLocalizer.text("overview.iot.bingbu-hall.kpi.devices.hint",
                "启用 6 台", Locale.US)).isEqualTo("6 enabled");
        // 换成别的键的文案，模板不匹配 → 原样返回中文
        assertThat(OverviewLocalizer.text("overview.iot.bingbu-hall.kpi.devices.hint",
                "已开始学 8 人", Locale.US)).isEqualTo("已开始学 8 人");
    }

    @Test
    @DisplayName("快照里的动态告警按语言渲染，原快照仍保留中文")
    void shouldLocalizeDynamicAlertInSnapshot() {
        OverviewSnapshot source = Overviews.builder("pm", "yingzao-bureau", "营造司")
                .alert(OverviewAlertLevel.CRITICAL, "overdue-work-items",
                        "有 4 件工作项拖过期限仍未完成，调度要介入", 4)
                .build();

        OverviewSnapshot localized = OverviewLocalizer.localize(source, Locale.US);

        assertThat(localized.alerts().get(0).text())
                .isEqualTo("4 work items are overdue and still open; scheduling must intervene");
        assertThat(source.alerts().get(0).text()).isEqualTo("有 4 件工作项拖过期限仍未完成，调度要介入");
    }

    @Test
    @DisplayName("已排版的中文数值串作为模板参数时换算成 K/M")
    void shouldLocalizeFormattedNumbers() {
        assertThat(OverviewLocalizer.text("overview.crm.libu-ritual-hall.alert.target-gap",
                "按加权管道测算，本月目标还差 ¥8.6万", Locale.US))
                .isEqualTo("Weighted pipeline shows a gap of ¥86.0K to the target for this month");
        // 中文请求不换算
        assertThat(OverviewLocalizer.text("overview.crm.libu-ritual-hall.alert.target-gap",
                "按加权管道测算，本月目标还差 ¥8.6万", Locale.SIMPLIFIED_CHINESE))
                .isEqualTo("按加权管道测算，本月目标还差 ¥8.6万");
    }

    @Test
    @DisplayName("口径句里带空格的数字不被误当成已排版数值")
    void shouldNotTouchSpacedNumbersInProse() {
        assertThat(OverviewLocalizer.text("overview.pay.duzhi-hall.alert.pending-timeout",
                "3 笔支付单超过 24 小时未支付，回调可能丢失", Locale.US))
                .isEqualTo("3 payment orders unpaid for over 24 hours; callbacks may be lost");
        assertThat(OverviewLocalizer.text("overview.pay.duzhi-hall.alert.pending-timeout",
                "超过 24 小时未支付，回调可能丢失", Locale.US))
                .isEqualTo("超过 24 小时未支付，回调可能丢失");
    }

    @Test
    @DisplayName("语义键优先：与中文原文无关的兜底值也按键翻译")
    void shouldPreferSemanticKeyOverChineseSource() {
        assertThat(OverviewLocalizer.text("overview.message.tongzheng-hall.title", "旧标题", Locale.US))
                .isEqualTo("Communications Hall");
        assertThat(OverviewLocalizer.text("overview.message.tongzheng-hall.kpi.rate.label", "旧指标", Locale.US))
                .isEqualTo("Delivery Rate");
    }

    @Test
    @DisplayName("语义键动态模板：参数从中文字典值反解后按目标语言渲染")
    void shouldResolveDynamicSemanticKey() {
        assertThat(OverviewLocalizer.text("overview.message.tongzheng-hall.kpi.rate.hint",
                "近 24h · 成功 9 / 失败 1", Locale.US))
                .isEqualTo("Last 24h - 9 succeeded / 1 failed");
        assertThat(OverviewLocalizer.text("overview.message.tongzheng-hall.chart.channel-fail.category.0",
                "近 7 日无失败", Locale.US))
                .isEqualTo("No failures in the last 7 days");
    }

    @Test
    @DisplayName("消息概览试点：标题/副标题/KPI/图表/告警/说明全部走语义键")
    void shouldLocalizeMessageOverviewByKeys() {
        OverviewSnapshot source = Overviews.builder("message", "tongzheng-hall", "通政殿")
                .subtitle("消息投递 · 09-01")
                .kpi(Overviews.percent("rate", "送达率", 0.95D, OverviewTone.WARN,
                        "近 24h · 成功 19 / 失败 1"))
                .chart(Overviews.chart("channel-fail", "近 7 日失败最多渠道", "bar", OverviewFormat.COUNT,
                        List.of("近 7 日无失败"), new OverviewSeries("失败", List.of(0d))))
                .alert(OverviewAlertLevel.CRITICAL, "backlog", "3 条消息超过 10 分钟仍未投出，业务方已认为发送成功", 3)
                .note("scope", "口径：投递按渠道 × 接收人各记一条（一条消息发 3 个渠道给 10 人 = 30 条）；"
                        + "送达率与 2D 投递看板同口径（成功 = 已送达 + 已读，失败 = 失败 + 退信），"
                        + "取近 24 小时；积压 = 状态仍在待投递 / 投递中且超过 10 分钟")
                .build();

        OverviewSnapshot result = OverviewLocalizer.localize(source, Locale.US);

        assertThat(result.title()).isEqualTo("Communications Hall");
        assertThat(result.subtitle()).isEqualTo("Message Delivery · 09-01");
        assertThat(result.kpis().get(0).label()).isEqualTo("Delivery Rate");
        assertThat(result.kpis().get(0).hint()).isEqualTo("Last 24h - 19 succeeded / 1 failed");
        assertThat(result.charts().get(0).title()).isEqualTo("Top failing channels in the last 7 days");
        assertThat(result.charts().get(0).categories()).containsExactly("No failures in the last 7 days");
        assertThat(result.alerts().get(0).text())
                .isEqualTo("3 messages have been pending for over 10 minutes; the business side considers them sent");
        assertThat(result.notes().get(0)).startsWith("Note: deliveries are counted")
                .endsWith("older than 10 minutes");
        // 原快照仍是中文，缓存可复用
        assertThat(source.title()).isEqualTo("通政殿");
        assertThat(source.alerts().get(0).text()).contains("业务方已认为发送成功");
    }

    @Test
    @DisplayName("P3 subtitle 键化：静态副标题整句走语义键")
    void shouldLocalizeStaticSubtitleByKey() {
        OverviewSnapshot source = Overviews.builder("contract", "mengfu-hall", "门府")
                .subtitle("合同印章 · 契约台账")
                .build();

        OverviewSnapshot result = OverviewLocalizer.localize(source, Locale.US);

        assertThat(result.subtitle()).isEqualTo("Contract Seals - Contract Ledger");
        assertThat(source.subtitle()).isEqualTo("合同印章 · 契约台账");
    }

    @Test
    @DisplayName("P3 subtitle 键化：动态副标题从中文模板反解参数后渲染")
    void shouldLocalizeDynamicSubtitleByKey() {
        OverviewSnapshot source = Overviews.builder("audit", "qiju-hall", "御史台")
                .subtitle("审计留痕 · 09-01")
                .build();

        OverviewSnapshot result = OverviewLocalizer.localize(source, Locale.US);

        assertThat(result.subtitle()).isEqualTo("Audit Trail · 09-01");
        assertThat(source.subtitle()).isEqualTo("审计留痕 · 09-01");
    }

    @Test
    @DisplayName("P3 subtitle 键化：多段后置模板与数枢殿特殊底同样可翻")
    void shouldLocalizeComplexSubtitleByKey() {
        assertThat(OverviewLocalizer.text("overview.lms.xingtan-hall.subtitle",
                "学习教化 · 近 30 个统计日", Locale.US))
                .isEqualTo("Learning and Outreach - Last 30 Reporting Days");
        assertThat(OverviewLocalizer.text("overview.monitor.shushu-hall.subtitle",
                "八方宫署 · 总控 · 13 殿在册", Locale.US))
                .isEqualTo("Hub of the Pivot - 13 halls registered");
    }
}
