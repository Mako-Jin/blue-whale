package com.bluewhale.overview;

/**
 * 概览语义键推导：把「服务 + 节点 + 条目 key」拼成稳定的词条键。
 *
 * <p>键只由结构信息构成，与中文原文解耦：改文案不会改键，缓存里的旧快照也能继续命中。
 * 动态文案（含运行时数字）的词条值保留 {@code {0}} 占位，参数由
 * {@link OverviewLocalizer} 从同键的中文模板反解，不再把中文原文当键。</p>
 *
 * <p>键格式：{@code overview.<service>.<nodeKey>.<域>.<条目 key>.<字段>}，
 * 例如 {@code overview.message.tongzheng-hall.kpi.today.label}。</p>
 *
 * @author BlueWhale
 */
public final class OverviewKeys {

    /** 统一前缀，避免与服务级业务键混淆 */
    private static final String PREFIX = "overview";

    /** 标题字段 */
    private static final String TITLE = "title";

    /** 副标题字段 */
    private static final String SUBTITLE = "subtitle";

    /** 指标域 */
    private static final String KPI = "kpi";

    /** 图表域 */
    private static final String CHART = "chart";

    /** 入口域 */
    private static final String LINK = "link";

    /** 告警域 */
    private static final String ALERT = "alert";

    /** 说明域 */
    private static final String NOTE = "note";

    /** 牌面文字字段 */
    private static final String LABEL = "label";

    /** 口径说明字段 */
    private static final String HINT = "hint";

    /** 单位字段 */
    private static final String UNIT = "unit";

    /** 横轴标签字段 */
    private static final String CATEGORY = "category";

    /** 序列字段 */
    private static final String SERIES = "series";

    /** 序列名字段 */
    private static final String NAME = "name";

    /**
     * 私有构造器：工具类，禁止实例化
     */
    private OverviewKeys() {
    }

    /**
     * 快照标题键
     *
     * @param service 服务一级前缀
     * @param nodeKey 节点 key
     * @return 语义键
     */
    public static String title(String service, String nodeKey) {
        return base(service, nodeKey) + "." + TITLE;
    }

    /**
     * 快照副标题键
     *
     * @param service 服务一级前缀
     * @param nodeKey 节点 key
     * @return 语义键
     */
    public static String subtitle(String service, String nodeKey) {
        return base(service, nodeKey) + "." + SUBTITLE;
    }

    /**
     * 指标字段键
     *
     * @param service 服务一级前缀
     * @param nodeKey 节点 key
     * @param kpiKey  指标 key
     * @param field   label / hint / unit
     * @return 语义键
     */
    public static String kpi(String service, String nodeKey, String kpiKey, String field) {
        return base(service, nodeKey) + "." + KPI + "." + kpiKey + "." + field;
    }

    /**
     * 指标牌面文字键
     *
     * @param service 服务一级前缀
     * @param nodeKey 节点 key
     * @param kpiKey  指标 key
     * @return 语义键
     */
    public static String kpiLabel(String service, String nodeKey, String kpiKey) {
        return kpi(service, nodeKey, kpiKey, LABEL);
    }

    /**
     * 指标口径说明键
     *
     * @param service 服务一级前缀
     * @param nodeKey 节点 key
     * @param kpiKey  指标 key
     * @return 语义键
     */
    public static String kpiHint(String service, String nodeKey, String kpiKey) {
        return kpi(service, nodeKey, kpiKey, HINT);
    }

    /**
     * 指标单位键
     *
     * @param service 服务一级前缀
     * @param nodeKey 节点 key
     * @param kpiKey  指标 key
     * @return 语义键
     */
    public static String kpiUnit(String service, String nodeKey, String kpiKey) {
        return kpi(service, nodeKey, kpiKey, UNIT);
    }

    /**
     * 图表标题键
     *
     * @param service  服务一级前缀
     * @param nodeKey  节点 key
     * @param chartKey 图表 key
     * @return 语义键
     */
    public static String chartTitle(String service, String nodeKey, String chartKey) {
        return base(service, nodeKey) + "." + CHART + "." + chartKey + "." + TITLE;
    }

    /**
     * 图表横轴标签键（按位置；未命中或文本不匹配时原样回落）
     *
     * @param service   服务一级前缀
     * @param nodeKey   节点 key
     * @param chartKey  图表 key
     * @param position  位置下标
     * @return 语义键
     */
    public static String chartCategory(String service, String nodeKey, String chartKey, int position) {
        return base(service, nodeKey) + "." + CHART + "." + chartKey + "." + CATEGORY + "." + position;
    }

    /**
     * 图表序列名键（按位置；未命中或文本不匹配时原样回落）
     *
     * @param service   服务一级前缀
     * @param nodeKey   节点 key
     * @param chartKey  图表 key
     * @param position  位置下标
     * @return 语义键
     */
    public static String chartSeries(String service, String nodeKey, String chartKey, int position) {
        return base(service, nodeKey) + "." + CHART + "." + chartKey + "." + SERIES + "."
                + position + "." + NAME;
    }

    /**
     * 入口文字键
     *
     * @param service 服务一级前缀
     * @param nodeKey 节点 key
     * @param linkKey 入口 key
     * @return 语义键
     */
    public static String linkLabel(String service, String nodeKey, String linkKey) {
        return base(service, nodeKey) + "." + LINK + "." + linkKey + "." + LABEL;
    }

    /**
     * 告警文字键
     *
     * @param service  服务一级前缀
     * @param nodeKey  节点 key
     * @param alertKey 告警业务 key
     * @return 语义键
     */
    public static String alert(String service, String nodeKey, String alertKey) {
        return base(service, nodeKey) + "." + ALERT + "." + alertKey;
    }

    /**
     * 说明文字键
     *
     * @param service 服务一级前缀
     * @param nodeKey 节点 key
     * @param noteKey 说明业务 key
     * @return 语义键
     */
    public static String note(String service, String nodeKey, String noteKey) {
        return base(service, nodeKey) + "." + NOTE + "." + noteKey;
    }

    /**
     * 拼接公共前缀
     *
     * @param service 服务一级前缀
     * @param nodeKey 节点 key
     * @return {@code overview.<service>.<nodeKey>}
     */
    private static String base(String service, String nodeKey) {
        return PREFIX + "." + service + "." + nodeKey;
    }
}
