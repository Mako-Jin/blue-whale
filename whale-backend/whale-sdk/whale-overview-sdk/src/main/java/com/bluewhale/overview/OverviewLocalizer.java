package com.bluewhale.overview;

import com.bluewhale.common.i18n.CommonMessageResolver;
import com.bluewhale.overview.model.OverviewAlert;
import com.bluewhale.overview.model.OverviewChart;
import com.bluewhale.overview.model.OverviewFormat;
import com.bluewhale.overview.model.OverviewKpi;
import com.bluewhale.overview.model.OverviewLink;
import com.bluewhale.overview.model.OverviewSeries;
import com.bluewhale.overview.model.OverviewSnapshot;
import com.bluewhale.overview.support.Overviews;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.MatchResult;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 概览快照出口本地化。
 *
 * <p>provider 在独立线程池执行、缓存键也不含语言，若在 provider 内部读语言上下文，
 * 既拿不到请求语言，又会让中英文结果写进同一条缓存互相串味。因此这里只在
 * {@link OverviewController} 的请求线程上对快照做一次纯函数替换：<b>缓存里始终存中文原文</b>，
 * 出口按字段值直接查 {@code i18n/common} 词条（中文原文即键），命中则换成当前语言，
 * 未命中原样返回。</p>
 *
 * <p>中文请求直接短路返回原对象，零拷贝、零行为变化。动态说明（告警长句、口径 hint、
 * 降级 note）的中文原文里含运行时数字，先用中文模板反向匹配抽出参数，再按请求语言
 * 渲染词条；未命中词条时原样回落中文，不会变成半截英文。已排版的数值串（1.2万、
 * 42秒）按同一套 Locale 重载反解成 K/M、s/min/h/d，保证概览出口的英文数字与前端
 * {@code overview.ts#formatValue} 的英文口径一致。</p>
 *
 * @author BlueWhale
 */
public final class OverviewLocalizer {

    /** 公共词条解析器（i18n/common，随 starter 分发） */
    private static final CommonMessageResolver RESOLVER = new CommonMessageResolver();

    /** 动态模板注册表（中文原文即键，含 {0} 占位）；随 core 词条包分发 */
    private static final String DYNAMIC_REGISTRY = "i18n/common/overview-dynamic-templates.txt";

    /** {n} 占位符 */
    private static final Pattern SLOT = Pattern.compile("\\{\\d+\\}");

    /** 已按中文口径排版的数值（万/亿），英文请求要换成 K/M */
    private static final Pattern ZH_SCALE = Pattern.compile("(¥?)(-?\\d[\\d,]*(?:\\.\\d+)?)(万|亿)");

    /** 已按中文口径排版的时长（天/小时/分钟/秒），英文请求要换成 d/h/min/s */
    private static final Pattern ZH_DURATION = Pattern.compile("(\\d+(?:\\.\\d+)?)(天|小时|分钟|秒)");

    /** 已按字面量长度降序的动态模板：长模板优先，避免短模板抢匹配 */
    private static final List<DynamicTemplate> DYNAMIC_TEMPLATES = loadDynamicTemplates();

    /** 语义键 → 中文模板（含反向匹配正则）；未命中缓存为 {@link #MISSING} */
    private static final Map<String, KeyTemplate> KEY_TEMPLATES = new ConcurrentHashMap<>();

    /** 键在中文资源包中不存在 */
    private static final KeyTemplate MISSING = new KeyTemplate(null, null);

    /** 本地化模板缓存上限（provider 数量有限，超出时整体清空而非淘汰单条） */
    private static final int TEMPLATE_CACHE_LIMIT = 4096;

    /**
     * 工具类不实例化。
     */
    private OverviewLocalizer() {
    }

    /**
     * 加载动态模板并编译反向匹配正则。
     *
     * @return 模板列表；注册表缺失时返回空列表（退化为仅静态本地化）
     */
    private static List<DynamicTemplate> loadDynamicTemplates() {
        List<DynamicTemplate> result = new ArrayList<>();
        try (InputStream in = OverviewLocalizer.class.getClassLoader().getResourceAsStream(DYNAMIC_REGISTRY)) {
            if (in == null) {
                return result;
            }
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    String template = line.trim();
                    if (!template.isEmpty() && SLOT.matcher(template).find()) {
                        result.add(new DynamicTemplate(template, compile(template)));
                    }
                }
            }
        } catch (IOException ex) {
            return result;
        }
        // 字面量越长越具体，优先命中（"{0}{1} 人" 不能抢走 "已开始学 {0} 人"）
        result.sort(Comparator.comparingInt((DynamicTemplate item) -> literalLength(item.template())).reversed());
        return result;
    }

    /**
     * 把中文模板编成正则：字面量原样转义，{n} 变为捕获组。
     *
     * @param template 中文模板
     * @return 反向匹配正则
     */
    private static Pattern compile(String template) {
        StringBuilder regex = new StringBuilder("^");
        int pos = 0;
        Matcher matcher = SLOT.matcher(template);
        while (matcher.find()) {
            regex.append(Pattern.quote(template.substring(pos, matcher.start())));
            regex.append("(.*?)");
            pos = matcher.end();
        }
        regex.append(Pattern.quote(template.substring(pos)));
        return Pattern.compile(regex.append("$").toString());
    }

    /**
     * 模板中字面字符数，用于给更具体的模板更高优先级。
     *
     * @param template 中文模板
     * @return 字面字符数
     */
    private static int literalLength(String template) {
        return SLOT.matcher(template).replaceAll("").length();
    }

    /**
     * 动态模板与其反向正则。
     *
     * @param template 中文模板
     * @param pattern  反向匹配正则
     */
    private record DynamicTemplate(String template, Pattern pattern) {
    }

    /**
     * 语义键对应的中文模板与反向匹配正则。
     *
     * @param chinese 中文模板；键不存在时为 {@code null}
     * @param pattern 含占位时的反向匹配正则；静态文案为 {@code null}
     */
    private record KeyTemplate(String chinese, Pattern pattern) {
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
        String service = snapshot.service();
        String nodeKey = snapshot.nodeKey();
        return new OverviewSnapshot(
                service,
                nodeKey,
                text(OverviewKeys.title(service, nodeKey), snapshot.title(), locale),
                text(OverviewKeys.subtitle(service, nodeKey), snapshot.subtitle(), locale),
                snapshot.generatedAt(),
                snapshot.state(),
                localizeKpis(service, nodeKey, snapshot.kpis(), locale),
                localizeCharts(service, nodeKey, snapshot.charts(), locale),
                localizeAlerts(service, nodeKey, snapshot.alerts(), locale),
                localizeLinks(service, nodeKey, snapshot.links(), locale),
                localizeNotes(service, nodeKey, snapshot.notes(), snapshot.noteKeys(), locale),
                snapshot.noteKeys());
    }

    /**
     * 优先按语义键本地化，未命中时回退中文原文键（兼容尚未迁移的 provider）。
     *
     * @param key    语义键，可空
     * @param value  中文原文（兜底），可空
     * @param locale 请求语言，可空（视为中文）
     * @return 命中词条时返回译文，否则返回原文
     */
    public static String text(String key, String value, Locale locale) {
        if (value == null || value.isBlank() || isChinese(locale)) {
            return value;
        }
        String keyed = resolveKeyed(key, value, locale);
        return keyed == null ? text(value, locale) : keyed;
    }

    /**
     * 按语义键解析；键不存在、中文模板缺失或原文与模板不匹配时返回 {@code null}。
     *
     * <p>动态参数从「同键的中文模板」反解，中文原文只作为值兜底，不再充当键。</p>
     *
     * @param key    语义键
     * @param value  中文原文
     * @param locale 请求语言
     * @return 译文；无法按键解析时返回 {@code null}
     */
    private static String resolveKeyed(String key, String value, Locale locale) {
        if (key == null || key.isBlank()) {
            return null;
        }
        try {
            String localized = RESOLVER.resolve(key, null, locale, null);
            if (localized == null) {
                return null;
            }
            KeyTemplate template = keyTemplate(key);
            if (template.pattern() == null) {
                // 静态词条：不再尝试反解参数
                return localizeNumbers(localized, locale);
            }
            if (template.chinese() == null) {
                return null;
            }
            Matcher matcher = template.pattern().matcher(value);
            if (!matcher.matches()) {
                return null;
            }
            Object[] args = new Object[matcher.groupCount()];
            for (int i = 0; i < args.length; i++) {
                args[i] = localizeNumbers(matcher.group(i + 1), locale);
            }
            return localizeNumbers(RESOLVER.resolve(key, args, locale, value), locale);
        } catch (RuntimeException ex) {
            return null;
        }
    }

    /**
     * 读取并缓存语义键的中文模板与反向匹配正则。
     *
     * @param key 语义键
     * @return 模板；键不存在时返回 {@link #MISSING}
     */
    private static KeyTemplate keyTemplate(String key) {
        KeyTemplate cached = KEY_TEMPLATES.get(key);
        if (cached != null) {
            return cached;
        }
        String chinese = null;
        try {
            chinese = RESOLVER.resolve(key, null, new Locale("zh", "CN"), null);
        } catch (RuntimeException ex) {
            // 词条元字符异常时按缺失处理，出口回落中文原文
            chinese = null;
        }
        KeyTemplate loaded = chinese == null
                ? MISSING
                : new KeyTemplate(chinese, SLOT.matcher(chinese).find() ? compile(chinese) : null);
        if (KEY_TEMPLATES.size() >= TEMPLATE_CACHE_LIMIT) {
            KEY_TEMPLATES.clear();
        }
        KEY_TEMPLATES.put(key, loaded);
        return loaded;
    }

    /**
     * 本地化一个文案字段（旧路径：中文原文即键）。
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
            // 1. 静态文案：中文原文即键，精确命中直接返回
            String exact = RESOLVER.resolve(value, null, locale, value);
            if (!exact.equals(value)) {
                return localizeNumbers(exact, locale);
            }
            // 2. 动态文案：渲染值反向匹配中文模板，抽出参数后按请求语言重渲染
            for (DynamicTemplate item : DYNAMIC_TEMPLATES) {
                Matcher matcher = item.pattern().matcher(value);
                if (!matcher.matches()) {
                    continue;
                }
                Object[] args = new Object[matcher.groupCount()];
                for (int i = 0; i < args.length; i++) {
                    args[i] = localizeNumbers(exactText(matcher.group(i + 1), locale), locale);
                }
                String rendered = RESOLVER.resolve(item.template(), args, locale, value);
                // 未命中目标语言词条时 RESOLVER 返回兜底原文，不当成译文
                return localizeNumbers(rendered.equals(value) ? value : rendered, locale);
            }
            return localizeNumbers(value, locale);
        } catch (RuntimeException ex) {
            // 词条里若出现未转义的 MessageFormat 元字符，不能让概览整体 500
            return value;
        }
    }

    /**
     * 只做精确词条替换，不再递归匹配动态模板（避免短模板误吞长句里的片段）。
     *
     * @param value  中文原文
     * @param locale 请求语言
     * @return 命中译文时返回译文，否则返回原文
     */
    private static String exactText(String value, Locale locale) {
        if (value == null || value.isBlank()) {
            return value;
        }
        try {
            return RESOLVER.resolve(value, null, locale, value);
        } catch (RuntimeException ex) {
            return value;
        }
    }

    /**
     * 把已按中文口径排版的数值串换成英文口径。
     *
     * <p>provider 在异步线程排好版后才进缓存，出口拿不到裸值，只能从「1.2万」「42秒」
     * 这类文本反解单位再重排。只匹配数字紧邻单位的写法，「7 天」这种口径句里的数字
     * 不会被误改。中文或未命中原样返回。</p>
     *
     * @param text   文案，可空
     * @param locale 请求语言
     * @return 英文请求下换成 K/M/B 与 s/min/h/d 的文本
     */
    private static String localizeNumbers(String text, Locale locale) {
        if (text == null || text.isBlank() || !isEnglishLocale(locale)) {
            return text;
        }
        String scaled = ZH_SCALE.matcher(text).replaceAll(match -> replaceScale(match, locale));
        return ZH_DURATION.matcher(scaled).replaceAll(match -> replaceDuration(match, locale));
    }

    /**
     * 万/亿数值换成 K/M。
     *
     * @param match  正则匹配
     * @param locale 请求语言
     * @return 替换文本；数值解析失败时返回原文
     */
    private static String replaceScale(MatchResult match, Locale locale) {
        Double value = parseNumber(match.group(2));
        if (value == null) {
            return match.group(0);
        }
        double raw = "亿".equals(match.group(3)) ? value * 1e8 : value * 1e4;
        return match.group(1) + Overviews.formatValue(OverviewFormat.COUNT, raw, locale);
    }

    /**
     * 天/小时/分钟/秒换成 d/h/min/s。
     *
     * @param match  正则匹配
     * @param locale 请求语言
     * @return 替换文本；数值解析失败时返回原文
     */
    private static String replaceDuration(MatchResult match, Locale locale) {
        Double value = parseNumber(match.group(1));
        if (value == null) {
            return match.group(0);
        }
        long seconds = switch (match.group(2)) {
            case "天" -> Math.round(value * 86_400);
            case "小时" -> Math.round(value * 3_600);
            case "分钟" -> Math.round(value * 60);
            default -> Math.round(value);
        };
        return Overviews.formatValue(OverviewFormat.DURATION, seconds, locale);
    }

    /**
     * 解析已排版的数字（可能带千分位）。
     *
     * @param text 数字文本
     * @return 数值；解析失败返回 {@code null}
     */
    private static Double parseNumber(String text) {
        try {
            return Double.valueOf(text.replace(",", ""));
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    /**
     * 是否按英文排版（与 {@code Overviews} 内部判定同口径，不暴露公共 API）。
     *
     * @param locale 请求语言，可空
     * @return 英文返回 {@code true}
     */
    private static boolean isEnglishLocale(Locale locale) {
        return locale != null && "en".equalsIgnoreCase(locale.getLanguage());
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
    private static List<OverviewKpi> localizeKpis(String service, String nodeKey, List<OverviewKpi> kpis,
                                                  Locale locale) {
        if (kpis == null || kpis.isEmpty()) {
            return kpis;
        }
        return kpis.stream()
                .map(kpi -> new OverviewKpi(kpi.key(),
                        text(OverviewKeys.kpiLabel(service, nodeKey, kpi.key()), kpi.label(), locale),
                        kpi.value(), kpi.format(),
                        text(OverviewKeys.kpiUnit(service, nodeKey, kpi.key()), kpi.unit(), locale),
                        kpi.tone(), kpi.deltaPercent(),
                        text(OverviewKeys.kpiHint(service, nodeKey, kpi.key()), kpi.hint(), locale)))
                .toList();
    }

    /**
     * 本地化图表文案（图题、横轴、序列名）。
     *
     * @param charts 图表列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<OverviewChart> localizeCharts(String service, String nodeKey, List<OverviewChart> charts,
                                                      Locale locale) {
        if (charts == null || charts.isEmpty()) {
            return charts;
        }
        return charts.stream()
                .map(chart -> new OverviewChart(chart.key(),
                        text(OverviewKeys.chartTitle(service, nodeKey, chart.key()), chart.title(), locale),
                        chart.type(), chart.format(),
                        localizeCategories(service, nodeKey, chart.key(), chart.categories(), locale),
                        localizeSeries(service, nodeKey, chart.key(), chart.series(), locale)))
                .toList();
    }

    /**
     * 本地化图表横轴（按位置绑定键；文本不匹配时原样保留）
     *
     * @param service    服务前缀
     * @param nodeKey    节点 key
     * @param chartKey   图表 key
     * @param categories 横轴标签
     * @param locale     请求语言
     * @return 新列表
     */
    private static List<String> localizeCategories(String service, String nodeKey, String chartKey,
                                                   List<String> categories, Locale locale) {
        if (categories == null || categories.isEmpty()) {
            return categories;
        }
        List<String> result = new ArrayList<>(categories.size());
        for (int i = 0; i < categories.size(); i++) {
            result.add(text(OverviewKeys.chartCategory(service, nodeKey, chartKey, i), categories.get(i), locale));
        }
        return List.copyOf(result);
    }

    /**
     * 本地化序列名。
     *
     * @param series 序列列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<OverviewSeries> localizeSeries(String service, String nodeKey, String chartKey,
                                                       List<OverviewSeries> series, Locale locale) {
        if (series == null || series.isEmpty()) {
            return series;
        }
        List<OverviewSeries> result = new ArrayList<>(series.size());
        for (int i = 0; i < series.size(); i++) {
            OverviewSeries item = series.get(i);
            result.add(new OverviewSeries(
                    text(OverviewKeys.chartSeries(service, nodeKey, chartKey, i), item.name(), locale),
                    item.values()));
        }
        return List.copyOf(result);
    }

    /**
     * 本地化告警文案。
     *
     * @param alerts 告警列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<OverviewAlert> localizeAlerts(String service, String nodeKey, List<OverviewAlert> alerts,
                                                      Locale locale) {
        if (alerts == null || alerts.isEmpty()) {
            return alerts;
        }
        List<OverviewAlert> result = new ArrayList<>(alerts.size());
        for (int i = 0; i < alerts.size(); i++) {
            OverviewAlert alert = alerts.get(i);
            String alertKey = alert.key() == null || alert.key().isBlank()
                    ? String.valueOf(i) : alert.key();
            result.add(new OverviewAlert(alert.level(),
                    text(OverviewKeys.alert(service, nodeKey, alertKey), alert.text(), locale),
                    alert.count(), alert.since(), alert.key()));
        }
        return List.copyOf(result);
    }

    /**
     * 本地化入口文案。
     *
     * @param links  入口列表，可空
     * @param locale 请求语言
     * @return 新列表
     */
    private static List<OverviewLink> localizeLinks(String service, String nodeKey, List<OverviewLink> links,
                                                    Locale locale) {
        if (links == null || links.isEmpty()) {
            return links;
        }
        return links.stream()
                .map(link -> new OverviewLink(link.key(),
                        text(OverviewKeys.linkLabel(service, nodeKey, link.key()), link.label(), locale),
                        link.path(), link.permission()))
                .toList();
    }

    /**
     * 本地化说明列表：有业务 key 用业务 key，否则按位置绑定。
     *
     * @param service  服务前缀
     * @param nodeKey  节点 key
     * @param notes    说明
     * @param noteKeys 语义键（与说明等长，可空）
     * @param locale   请求语言
     * @return 新列表
     */
    private static List<String> localizeNotes(String service, String nodeKey, List<String> notes,
                                              List<String> noteKeys, Locale locale) {
        if (notes == null || notes.isEmpty()) {
            return notes;
        }
        List<String> result = new ArrayList<>(notes.size());
        for (int i = 0; i < notes.size(); i++) {
            String noteKey = noteKeys != null && i < noteKeys.size() ? noteKeys.get(i) : null;
            String suffix = noteKey == null || noteKey.isBlank() ? String.valueOf(i) : noteKey;
            result.add(text(OverviewKeys.note(service, nodeKey, suffix), notes.get(i), locale));
        }
        return List.copyOf(result);
    }
}
