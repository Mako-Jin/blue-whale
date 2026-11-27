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
 * 概览出口本地化测试：翻译静态 label、保留动态文案、不改缓存里的中文原文。
 *
 * @author BlueWhale
 */
class OverviewLocalizerTest {

    /**
     * 造一份含全部文案字段的中文快照。
     *
     * @return 快照
     */
    private OverviewSnapshot snapshot() {
        return Overviews.builder("erp", "hubu-hall", "户部")
                .subtitle("经营驾驶舱")
                .kpi(Overviews.count("orders", "订单数", 12, OverviewTone.FLAT, null))
                .chart(Overviews.chart("status", "订单状态分布", "bar", OverviewFormat.COUNT,
                        List.of("待支付", "待发货"), new OverviewSeries("订单数", List.of(12d, 3d))))
                .alert(OverviewAlertLevel.WARNING, "3 单已收款未发货", 3)
                .link(new OverviewLink("ledger", "订单台账", "/erp/order", null))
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
    @DisplayName("英文请求翻译全部静态 label")
    void shouldLocalizeStaticLabels() {
        OverviewSnapshot result = OverviewLocalizer.localize(snapshot(), Locale.US);

        assertThat(result.title()).isEqualTo("Ministry of Revenue");
        assertThat(result.subtitle()).isEqualTo("Business Cockpit");
        assertThat(result.kpis().get(0).label()).isEqualTo("Orders");
        assertThat(result.charts().get(0).title()).isEqualTo("Order Status");
        assertThat(result.charts().get(0).categories()).containsExactly("Pending Payment", "To Ship");
        assertThat(result.charts().get(0).series().get(0).name()).isEqualTo("Orders");
        assertThat(result.links().get(0).label()).isEqualTo("Order Register");
    }

    @Test
    @DisplayName("未键化的动态文案保持中文，不出现半截英文")
    void shouldKeepUntranslatedDynamicText() {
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
        assertThat(source.kpis().get(0).label()).isEqualTo("订单数");
        assertThat(source.charts().get(0).categories()).containsExactly("待支付", "待发货");
    }

    @Test
    @DisplayName("纯文案工具方法：命中翻译、未命中回落、中文短路")
    void shouldResolveText() {
        assertThat(OverviewLocalizer.text("礼部", Locale.US)).isEqualTo("Ministry of Rites");
        assertThat(OverviewLocalizer.text("不存在的文案", Locale.US)).isEqualTo("不存在的文案");
        assertThat(OverviewLocalizer.text("礼部", Locale.SIMPLIFIED_CHINESE)).isEqualTo("礼部");
        assertThat(OverviewLocalizer.text(null, Locale.US)).isNull();
    }

    @Test
    @DisplayName("英文翻译必须与中文不同（负向验证：翻译未落地时失败）")
    void shouldHaveRealEnglishTranslation() {
        OverviewSnapshot source = snapshot();

        assertThat(OverviewLocalizer.localize(source, Locale.US).title()).isNotEqualTo(source.title());
    }

    @Test
    @DisplayName("note/hint 静态口径文案按语言翻译（含 = 号的键也要命中）")
    void shouldLocalizeStaticNotesAndHints() {
        // 含 "=" 的中文键在 properties 里以 \= 转义存储，解析器须能反查命中
        assertThat(OverviewLocalizer.text("近 24h · biz_status=0", Locale.US))
                .isEqualTo("Last 24h - biz_status=0");
        assertThat(OverviewLocalizer.text("按根文件计", Locale.US)).isEqualTo("Counted by root file");
        assertThat(OverviewLocalizer.text("未识别租户上下文，仅展示空口径（请从网关携带租户头访问）", Locale.US))
                .isEqualTo("No tenant context recognized; showing empty figures only "
                        + "(please access with the tenant header from the gateway)");

        OverviewSnapshot localized = OverviewLocalizer.localize(
                Overviews.builder("audit", "audit-hall", "数枢殿")
                        .note("口径：MES 综合看板快照")
                        .build(),
                Locale.US);
        assertThat(localized.notes()).containsExactly("Definition: MES overview dashboard snapshot");
    }

    @Test
    @DisplayName("静态告警文本按语言翻译，动态告警回落中文")
    void shouldLocalizeStaticAlertText() {
        assertThat(OverviewLocalizer.text("乐坊还是空的：曲库一支曲子都没有", Locale.US))
                .isEqualTo("The music hall is empty: not a single track in the library");
        assertThat(OverviewLocalizer.text("还没有登记合同，盟府暂时无账可理", Locale.US))
                .isEqualTo("No contracts registered; the alliance office has no accounts to handle");
        // 与词条模板不匹配的动态句须回落中文原文，不能出现半截英文
        assertThat(OverviewLocalizer.text("3 单已收款未发货", Locale.US)).isEqualTo("3 单已收款未发货");
    }

    @Test
    @DisplayName("动态文案按中文模板反向匹配参数，再按请求语言渲染")
    void shouldLocalizeDynamicText() {
        assertThat(OverviewLocalizer.text("有 3 件工作项拖过期限仍未完成，调度要介入", Locale.US))
                .isEqualTo("3 work items are overdue and still open; scheduling must intervene");
        assertThat(OverviewLocalizer.text("有 2 份合同 30 天内到期，续签要提前谈", Locale.US))
                .isEqualTo("2 contracts expire within 30 days; negotiate renewals early");
        assertThat(OverviewLocalizer.text("有 3 件工作项拖过期限仍未完成，调度要介入",
                Locale.SIMPLIFIED_CHINESE)).isEqualTo("有 3 件工作项拖过期限仍未完成，调度要介入");
    }

    @Test
    @DisplayName("多参数动态文案按占位顺序替换，数字不做千分位分组")
    void shouldLocalizeDynamicTextWithMultipleSlots() {
        assertThat(OverviewLocalizer.text("今日任务失败 2 次，涉及 5 个任务", Locale.US))
                .isEqualTo("2 task failures today, involving 5 tasks");
        assertThat(OverviewLocalizer.text("待办超时 1234 个，最久已超时 12 小时", Locale.US))
                .isEqualTo("1234 overdue to-dos, the oldest by 12 hours");
        assertThat(OverviewLocalizer.text("近 7 日 42 条", Locale.US))
                .isEqualTo("42 in the last 7 days");
    }

    @Test
    @DisplayName("短模板不抢长模板：字面量更具体的模板优先命中")
    void shouldPreferSpecificDynamicTemplate() {
        assertThat(OverviewLocalizer.text("已开始学 8 人", Locale.US))
                .isEqualTo("8 people have started learning");
        assertThat(OverviewLocalizer.text("启用 6 台", Locale.US))
                .isEqualTo("6 enabled");
    }

    @Test
    @DisplayName("快照里的动态告警与 hint 按语言渲染，原快照仍保留中文")
    void shouldLocalizeDynamicAlertInSnapshot() {
        OverviewSnapshot source = Overviews.builder("pm", "pm-hall", "营造司")
                .alert(OverviewAlertLevel.CRITICAL, "有 4 件工作项拖过期限仍未完成，调度要介入", 4)
                .build();

        OverviewSnapshot localized = OverviewLocalizer.localize(source, Locale.US);

        assertThat(localized.alerts().get(0).text())
                .isEqualTo("4 work items are overdue and still open; scheduling must intervene");
        assertThat(source.alerts().get(0).text()).isEqualTo("有 4 件工作项拖过期限仍未完成，调度要介入");
    }

    @Test
    @DisplayName("已排版的中文数值串在英文出口换算成 K/M 与 s/min/h/d")
    void shouldLocalizeFormattedNumbers() {
        assertThat(OverviewLocalizer.text("1.2万", Locale.US)).isEqualTo("12.0K");
        assertThat(OverviewLocalizer.text("1.23亿", Locale.US)).isEqualTo("123.0M");
        assertThat(OverviewLocalizer.text("¥8.6万", Locale.US)).isEqualTo("¥86.0K");
        assertThat(OverviewLocalizer.text("42秒", Locale.US)).isEqualTo("42s");
        assertThat(OverviewLocalizer.text("5分钟", Locale.US)).isEqualTo("5min");
        assertThat(OverviewLocalizer.text("2.0小时", Locale.US)).isEqualTo("2.0h");
        assertThat(OverviewLocalizer.text("2.0天", Locale.US)).isEqualTo("2.0d");
        // 中文请求与无上下文都不换算
        assertThat(OverviewLocalizer.text("1.2万", Locale.SIMPLIFIED_CHINESE)).isEqualTo("1.2万");
        assertThat(OverviewLocalizer.text("1.2万", null)).isEqualTo("1.2万");
    }

    @Test
    @DisplayName("口径句里带空格的数字不被误当成已排版数值")
    void shouldNotTouchSpacedNumbersInProse() {
        assertThat(OverviewLocalizer.text("超过 24 小时未支付，回调可能丢失", Locale.US))
                .isEqualTo("超过 24 小时未支付，回调可能丢失");
        assertThat(OverviewLocalizer.text("3 笔支付单超过 24 小时未支付，回调可能丢失", Locale.US))
                .isEqualTo("3 payment orders unpaid for over 24 hours; callbacks may be lost");
    }

    @Test
    @DisplayName("动态模板抽出的已排版数值参数按英文口径重排")
    void shouldLocalizeFormattedNumberInDynamicText() {
        assertThat(OverviewLocalizer.text("按加权管道测算，本月目标还差 ¥8.6万", Locale.US))
                .isEqualTo("Weighted pipeline shows a gap of ¥86.0K to the target for this month");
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
