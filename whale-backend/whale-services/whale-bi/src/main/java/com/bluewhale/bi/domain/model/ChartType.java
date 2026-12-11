package com.bluewhale.bi.domain.model;

import com.bluewhale.bi.domain.exception.BiErrorCode;

import java.util.HashMap;
import java.util.Map;

/**
 * 图表类型注册表（M1 的 14 个数据组件）。
 *
 * <p>每个类型声明槽位数量上下限：编译层据此拒绝「饼图塞两个维度」「指标卡塞三个度量」
 * 这类无法渲染的配置，避免错误配置落到 SQL 层才暴露。</p>
 *
 * @author BlueWhale
 */
public enum ChartType {

    /** 折线图 */
    LINE("line", 0, 3, 1, 5),

    /** 柱状图 */
    BAR("bar", 0, 3, 1, 5),

    /** 堆叠柱状图 */
    STACKED_BAR("stackedBar", 1, 3, 1, 5),

    /** 饼图 */
    PIE("pie", 1, 1, 1, 2),

    /** 环形图 */
    DONUT("donut", 1, 1, 1, 2),

    /** 散点图 */
    SCATTER("scatter", 0, 3, 1, 3),

    /** 雷达图 */
    RADAR("radar", 1, 1, 1, 6),

    /** 漏斗图 */
    FUNNEL("funnel", 1, 1, 1, 2),

    /** 仪表盘 */
    GAUGE("gauge", 0, 0, 1, 1),

    /** 热力图 */
    HEATMAP("heatmap", 2, 2, 1, 2),

    /** 区域地图 */
    MAP("map", 1, 1, 1, 2),

    /** 表格 */
    TABLE("table", 0, 5, 0, 6),

    /** 指标卡 */
    METRIC("metric", 0, 0, 1, 1),

    /** 进度条排行 */
    PROGRESS("progress", 1, 1, 1, 1);

    /** 前端注册表使用的类型编码 */
    private static final Map<String, ChartType> CODE_INDEX = new HashMap<>();

    static {
        for (ChartType type : values()) {
            CODE_INDEX.put(type.code, type);
        }
    }

    /** 类型编码 */
    private final String code;

    /** 最少维度数 */
    private final int minDimensions;

    /** 最多维度数 */
    private final int maxDimensions;

    /** 最少度量数 */
    private final int minMeasures;

    /** 最多度量数 */
    private final int maxMeasures;

    /**
     * 构造图表类型。
     *
     * @param code 类型编码
     * @param minDimensions 最少维度数
     * @param maxDimensions 最多维度数
     * @param minMeasures 最少度量数
     * @param maxMeasures 最多度量数
     */
    ChartType(String code, int minDimensions, int maxDimensions, int minMeasures, int maxMeasures) {
        this.code = code;
        this.minDimensions = minDimensions;
        this.maxDimensions = maxDimensions;
        this.minMeasures = minMeasures;
        this.maxMeasures = maxMeasures;
    }

    /**
     * 按编码解析图表类型。
     *
     * @param code 类型编码
     * @return 图表类型
     * @throws com.bluewhale.common.core.exception.BizException 类型不受支持
     */
    public static ChartType fromCode(String code) {
        ChartType type = code == null ? null : CODE_INDEX.get(code.trim());
        if (type == null) {
            throw BiErrorCode.exception(BiErrorCode.CHART_TYPE_UNSUPPORTED);
        }
        return type;
    }

    /**
     * 获取类型编码。
     *
     * @return 类型编码
     */
    public String getCode() {
        return code;
    }

    /**
     * 获取最少维度数。
     *
     * @return 最少维度数
     */
    public int getMinDimensions() {
        return minDimensions;
    }

    /**
     * 获取最多维度数。
     *
     * @return 最多维度数
     */
    public int getMaxDimensions() {
        return maxDimensions;
    }

    /**
     * 获取最少度量数。
     *
     * @return 最少度量数
     */
    public int getMinMeasures() {
        return minMeasures;
    }

    /**
     * 获取最多度量数。
     *
     * @return 最多度量数
     */
    public int getMaxMeasures() {
        return maxMeasures;
    }
}
