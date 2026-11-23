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
}
