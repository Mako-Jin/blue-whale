package com.bluewhale.bi.domain.model;

import com.bluewhale.bi.domain.exception.BiErrorCode;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * 聚合函数白名单。
 *
 * <p>前端只能从这 6 个函数中选，编译层不接受任何自由文本聚合表达式——这是
 * 「图表配置零 SQL」的关键约束。</p>
 *
 * @author BlueWhale
 */
public enum AggregateType {

    /** 求和 */
    SUM("SUM"),

    /** 平均 */
    AVG("AVG"),

    /** 计数 */
    COUNT("COUNT"),

    /** 去重计数 */
    COUNT_DISTINCT("COUNT_DISTINCT"),

    /** 最大值 */
    MAX("MAX"),

    /** 最小值 */
    MIN("MIN");

    /** 编码索引 */
    private static final Map<String, AggregateType> CODE_INDEX = new HashMap<>();

    static {
        for (AggregateType type : values()) {
            CODE_INDEX.put(type.code, type);
        }
    }

    /** 类型编码 */
    private final String code;

    /**
     * 构造聚合类型。
     *
     * @param code 类型编码
     */
    AggregateType(String code) {
        this.code = code;
    }

    /**
     * 按编码解析聚合类型（大小写不敏感）。
     *
     * @param code 聚合编码
     * @return 聚合类型
     * @throws com.bluewhale.common.core.exception.BizException 聚合函数不受支持
     */
    public static AggregateType fromCode(String code) {
        AggregateType type = code == null ? null
                : CODE_INDEX.get(code.trim().toUpperCase(Locale.ROOT));
        if (type == null) {
            throw BiErrorCode.exception(BiErrorCode.CHART_AGG_UNSUPPORTED);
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
     * 判断是否只允许数值型字段。
     *
     * @return SUM / AVG 返回 {@code true}
     */
    public boolean requiresNumericField() {
        return this == SUM || this == AVG;
    }
}
