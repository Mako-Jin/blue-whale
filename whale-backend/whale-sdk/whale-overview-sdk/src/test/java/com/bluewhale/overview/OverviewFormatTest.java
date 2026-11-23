package com.bluewhale.overview;

import com.bluewhale.overview.model.OverviewFormat;
import com.bluewhale.overview.model.OverviewKpi;
import com.bluewhale.overview.support.Overviews;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Locale;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 排版口径测试：{@link Overviews#formatValue} 必须与前端 `overview.ts#formatValue` 逐条对齐。
 *
 * <p>为什么这条要有测试：汇总类 provider（数枢殿总控）在服务端把多路快照压成一张表，
 * 表格里的数字由这里排版。一旦阈值或进位与前端不一致，同一份数据在城里（前端排）
 * 与屏风上（服务端排）会显示成两个数 —— 这类分歧没人能判断谁对。</p>
 *
 * @author BlueWhale
 */
class OverviewFormatTest {

    @Test
    @DisplayName("计数：万 / 亿折算，其余千分位")
    void shouldFormatCount() {
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 0)).isEqualTo("0");
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 999)).isEqualTo("999");
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 1234)).isEqualTo("1,234");
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 12_345)).isEqualTo("1.2万");
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 123_456_789)).isEqualTo("1.23亿");
    }

    @Test
    @DisplayName("金额：带 ￥ 前缀，万 / 亿同阈值")
    void shouldFormatMoney() {
        assertThat(Overviews.formatValue(OverviewFormat.MONEY, 860)).isEqualTo("¥860");
        assertThat(Overviews.formatValue(OverviewFormat.MONEY, 86_400)).isEqualTo("¥8.6万");
        assertThat(Overviews.formatValue(OverviewFormat.MONEY, 250_000_000)).isEqualTo("¥2.50亿");
    }

    @Test
    @DisplayName("百分比：值传比率，显示乘 100（0.82 → 82.0%）")
    void shouldFormatPercent() {
        assertThat(Overviews.formatValue(OverviewFormat.PERCENT, 0.82)).isEqualTo("82.0%");
        // 真实的 0.8%（比率 0.008）不能被显示成 80%
        assertThat(Overviews.formatValue(OverviewFormat.PERCENT, 0.008)).isEqualTo("0.8%");
    }

    @Test
    @DisplayName("时长：秒 → 天 / 小时 / 分钟")
    void shouldFormatDuration() {
        assertThat(Overviews.formatValue(OverviewFormat.DURATION, 42)).isEqualTo("42秒");
        assertThat(Overviews.formatValue(OverviewFormat.DURATION, 300)).isEqualTo("5分钟");
        assertThat(Overviews.formatValue(OverviewFormat.DURATION, 7_200)).isEqualTo("2.0小时");
        assertThat(Overviews.formatValue(OverviewFormat.DURATION, 172_800)).isEqualTo("2.0天");
    }

    @Test
    @DisplayName("文本：整数不带小数点")
    void shouldFormatText() {
        assertThat(Overviews.formatValue(OverviewFormat.TEXT, 42)).isEqualTo("42");
        assertThat(Overviews.formatValue(OverviewFormat.TEXT, 1.5)).isEqualTo("1.5");
    }

    @Test
    @DisplayName("英文计数：K / M / B 折算，与前端 overview.ts 英文分支逐条对齐")
    void shouldFormatCountInEnglish() {
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 999, Locale.US)).isEqualTo("999");
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 1234, Locale.US)).isEqualTo("1.2K");
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 12_345, Locale.US)).isEqualTo("12.3K");
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 123_456_789, Locale.US)).isEqualTo("123.5M");
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 2_500_000_000d, Locale.US)).isEqualTo("2.5B");
    }

    @Test
    @DisplayName("英文金额与时长：¥ 前缀保留，单位换 s/min/h/d")
    void shouldFormatMoneyAndDurationInEnglish() {
        assertThat(Overviews.formatValue(OverviewFormat.MONEY, 860, Locale.US)).isEqualTo("¥860");
        assertThat(Overviews.formatValue(OverviewFormat.MONEY, 86_400, Locale.US)).isEqualTo("¥86.4K");
        assertThat(Overviews.formatValue(OverviewFormat.MONEY, 250_000_000, Locale.US)).isEqualTo("¥250.0M");
        assertThat(Overviews.formatValue(OverviewFormat.DURATION, 42, Locale.US)).isEqualTo("42s");
        assertThat(Overviews.formatValue(OverviewFormat.DURATION, 300, Locale.US)).isEqualTo("5min");
        assertThat(Overviews.formatValue(OverviewFormat.DURATION, 7_200, Locale.US)).isEqualTo("2.0h");
        assertThat(Overviews.formatValue(OverviewFormat.DURATION, 172_800, Locale.US)).isEqualTo("2.0d");
    }

    @Test
    @DisplayName("百分比两种语言同口径；旧两参签名保持中文不变")
    void shouldKeepPercentAndLegacySignature() {
        assertThat(Overviews.formatValue(OverviewFormat.PERCENT, 0.82, Locale.US)).isEqualTo("82.0%");
        assertThat(Overviews.formatValue(OverviewFormat.PERCENT, 0.008, Locale.US)).isEqualTo("0.8%");
        assertThat(Overviews.formatValue(OverviewFormat.COUNT, 12_345)).isEqualTo("1.2万");
        assertThat(Overviews.formatValue(OverviewFormat.DURATION, 300)).isEqualTo("5分钟");
    }

    @Test
    @DisplayName("formatKpi：只有计数类追加单位（金额再拼单位会变成 ￥12万元）")
    void shouldAppendUnitOnlyForCount() {
        OverviewKpi orders = new OverviewKpi("orders", "订单", 88, OverviewFormat.COUNT, "件", null, null, null);
        OverviewKpi revenue = new OverviewKpi("revenue", "营收", 88_000, OverviewFormat.MONEY, "元", null, null, null);

        assertThat(Overviews.formatKpi(orders)).isEqualTo("88件");
        assertThat(Overviews.formatKpi(revenue)).isEqualTo("¥8.8万");
        assertThat(Overviews.formatKpi(null)).isEqualTo("—");
        // 单位字段由出口本地化，formatKpi 只负责数值口径
        assertThat(Overviews.formatKpi(orders, Locale.US)).isEqualTo("88件");
        assertThat(Overviews.formatKpi(revenue, Locale.US)).isEqualTo("¥88.0K");
    }
}
