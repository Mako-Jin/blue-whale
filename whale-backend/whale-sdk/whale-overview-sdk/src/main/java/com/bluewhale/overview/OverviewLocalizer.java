package com.bluewhale.overview;

import com.bluewhale.common.i18n.CommonMessageResolver;
import com.bluewhale.overview.model.OverviewAlert;
import com.bluewhale.overview.model.OverviewChart;
import com.bluewhale.overview.model.OverviewKpi;
import com.bluewhale.overview.model.OverviewLink;
import com.bluewhale.overview.model.OverviewSeries;
import com.bluewhale.overview.model.OverviewSnapshot;

import java.util.List;
import java.util.Locale;

/**
 * 概览快照出口本地化。
 *
 * <p>provider 在独立线程池执行、缓存键也不含语言，若在 provider 内部读语言上下文，
 * 既拿不到请求语言，又会让中英文结果写进同一条缓存互相串味。因此这里只在
 * {@link OverviewController} 的请求线程上对快照做一次纯函数替换：<b>缓存里始终存中文原文</b>，
 * 出口按字段值直接查 {@code i18n/common} 词条（中文原文即键），命中则换成当前语言，
 * 未命中原样返回。</p>
 *
 * <p>中文请求直接短路返回原对象，零拷贝、零行为变化；动态说明（告警长句、口径 hint、
 * 降级 note）本批没有词条，自动回落到中文，不会变成半截英文。</p>
 *
 * @author BlueWhale
 */
public final class OverviewLocalizer {

    /** 公共词条解析器（i18n/common，随 starter 分发） */
    private static final CommonMessageResolver RESOLVER = new CommonMessageResolver();

    /**
     * 工具类不实例化。
     */
    private OverviewLocalizer() {
    }

    /**
     * 按语言本地化一份快照（不改原对象，不碰缓存）。
     *
     * @param snapshot 原始快照，可空
     * @param locale   请求语言，可空（视为中文）
     * @return 本地化后的快照；中文或空快照时原样返回
     */
    public static OverviewSnapshot localize(OverviewSnapshot snapshot, Locale locale) {
        if (snapshot == null || isChinese(locale)) {
            return snapshot;
        }
        return new OverviewSnapshot(
                snapshot.service(),
                snapshot.nodeKey(),
                text(snapshot.title(), locale),
                text(snapshot.subtitle(), locale),
                snapshot.generatedAt(),
                snapshot.state(),
                localizeKpis(snapshot.kpis(), locale),
                localizeCharts(snapshot.charts(), locale),
                localizeAlerts(snapshot.alerts(), locale),
                localizeLinks(snapshot.links(), locale),
                localizeList(snapshot.notes(), locale));
    }

    /**
     * 本地化一个文案字段。
     *
     * @param value  中文原文，可空
     * @param locale 请求语言，可空（视为中文）
     * @return 命中词条时返回译文，否则返回原文
     */
    public static String text(String value, Locale locale) {
        if (value == null || value.isBlank() || isChinese(locale)) {
            return value;
        }
        try {
            return RESOLVER.resolve(value, null, locale, value);
        } catch (RuntimeException ex) {
            // 词条里若出现未转义的 MessageFormat 元字符，不能让概览整体 500
            return value;
        }
    }

    /**
     * 是否按中文处理（含无语言上下文）。
     *
     * @param locale 请求语言，可空
     * @return 中文或空时返回 {@code true}
     */
    private static boolean isChinese(Locale locale) {
        return locale == null || "zh".equalsIgnoreCase(locale.getLanguage());
    }

    /**
     * 本地化指标文案。
     *
     * @param kpis   指标列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<OverviewKpi> localizeKpis(List<OverviewKpi> kpis, Locale locale) {
        if (kpis == null || kpis.isEmpty()) {
            return kpis;
        }
        return kpis.stream()
                .map(kpi -> new OverviewKpi(kpi.key(), text(kpi.label(), locale), kpi.value(), kpi.format(),
                        text(kpi.unit(), locale), kpi.tone(), kpi.deltaPercent(), text(kpi.hint(), locale)))
                .toList();
    }

    /**
     * 本地化图表文案（图题、横轴、序列名）。
     *
     * @param charts 图表列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<OverviewChart> localizeCharts(List<OverviewChart> charts, Locale locale) {
        if (charts == null || charts.isEmpty()) {
            return charts;
        }
        return charts.stream()
                .map(chart -> new OverviewChart(chart.key(), text(chart.title(), locale), chart.type(),
                        chart.format(), localizeList(chart.categories(), locale), localizeSeries(chart.series(), locale)))
                .toList();
    }

    /**
     * 本地化序列名。
     *
     * @param series 序列列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<OverviewSeries> localizeSeries(List<OverviewSeries> series, Locale locale) {
        if (series == null || series.isEmpty()) {
            return series;
        }
        return series.stream()
                .map(item -> new OverviewSeries(text(item.name(), locale), item.values()))
                .toList();
    }

    /**
     * 本地化告警文案。
     *
     * @param alerts 告警列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<OverviewAlert> localizeAlerts(List<OverviewAlert> alerts, Locale locale) {
        if (alerts == null || alerts.isEmpty()) {
            return alerts;
        }
        return alerts.stream()
                .map(alert -> new OverviewAlert(alert.level(), text(alert.text(), locale), alert.count(), alert.since()))
                .toList();
    }

    /**
     * 本地化入口文案。
     *
     * @param links  入口列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<OverviewLink> localizeLinks(List<OverviewLink> links, Locale locale) {
        if (links == null || links.isEmpty()) {
            return links;
        }
        return links.stream()
                .map(link -> new OverviewLink(link.key(), text(link.label(), locale), link.path(), link.permission()))
                .toList();
    }

    /**
     * 本地化一组纯文案。
     *
     * @param values 文案列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<String> localizeList(List<String> values, Locale locale) {
        if (values == null || values.isEmpty()) {
            return values;
        }
        return values.stream().map(value -> text(value, locale)).toList();
    }
}
