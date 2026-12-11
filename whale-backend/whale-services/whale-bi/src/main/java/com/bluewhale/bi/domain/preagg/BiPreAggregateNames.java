package com.bluewhale.bi.domain.preagg;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.extract.BiExtractNames;
import com.bluewhale.bi.domain.model.AggregateType;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 预聚合汇总表的命名与列类型规则（纯领域逻辑，不依赖框架）。
 *
 * <p><b>安全边界</b>：汇总表名会被拼进 DDL/DML，因此只放行 {@code bi_agg_} 前缀的
 * 小写标识符；列名沿用 {@link BiExtractNames#requireIdentifier} 的白名单，列类型由
 * 数据源类型名映射到固定白名单，不把数据源返回的类型文本直接拼进 DDL。</p>
 *
 * <p>与宽表分前缀的意义：{@code bi_ext_} 是明细派生表，{@code bi_agg_} 是聚合派生表，
 * 删除某一类时不会误删另一类。</p>
 *
 * @author BlueWhale
 */
public final class BiPreAggregateNames {

    /** 汇总表前缀（服务端只允许操作该前缀的表） */
    public static final String TABLE_PREFIX = "bi_agg_";

    /** 汇总表名最大长度（MySQL 标识符上限 64） */
    private static final int MAX_TABLE_LENGTH = 64;

    /** 编码在表名中保留的最大长度 */
    private static final int MAX_CODE_LENGTH = 30;

    /** 合法汇总表名（全小写、以 bi_agg_ 开头） */
    private static final Pattern TABLE_NAME = Pattern.compile("^bi_agg_[a-z0-9_]{1,57}$");

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiPreAggregateNames() {
    }

    /**
     * 生成汇总表名：{@code bi_agg_<预聚合ID>_<编码截断>}。
     *
     * @param aggregateId 预聚合主键（必须已落库）
     * @param code 预聚合编码
     * @return 汇总表名
     * @throws com.bluewhale.common.core.exception.BizException 主键为空
     */
    public static String tableName(Long aggregateId, String code) {
        if (aggregateId == null) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_TABLE_INVALID,
                    "预聚合尚未落库，无法生成汇总表名");
        }
        String suffix = sanitize(code);
        String name = TABLE_PREFIX + aggregateId + (suffix.isEmpty() ? "" : "_" + suffix);
        return name.length() > MAX_TABLE_LENGTH ? name.substring(0, MAX_TABLE_LENGTH) : name;
    }

    /**
     * 校验汇总表名（必须带服务端前缀且为合法小写标识符）。
     *
     * @param table 汇总表名
     * @return 校验后的表名
     * @throws com.bluewhale.common.core.exception.BizException 表名非法
     */
    public static String requireTable(String table) {
        if (table == null || !TABLE_NAME.matcher(table).matches()) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_TABLE_INVALID, "汇总表名非法：" + table);
        }
        return table;
    }

    /**
     * 校验列名（复用宽表的标识符白名单，错误码换成预聚合口径）。
     *
     * @param identifier 列名
     * @param label 用途
     * @return 校验后的列名
     * @throws com.bluewhale.common.core.exception.BizException 列名非法
     */
    public static String requireColumn(String identifier, String label) {
        if (identifier == null || identifier.isBlank()
                || !identifier.matches("^[A-Za-z_][A-Za-z0-9_]{0,63}$")) {
            throw BiErrorCode.exception(BiErrorCode.PRE_AGGREGATE_MEASURE_INVALID,
                    label + " 必须是字母开头的合法列名：" + identifier);
        }
        return identifier;
    }

    /**
     * 维度列类型（与宽表同口径）。
     *
     * @param sqlType 数据源列类型名
     * @return DDL 列类型
     */
    public static String dimensionColumnType(String sqlType) {
        return BiExtractNames.columnType(sqlType);
    }

    /**
     * 度量列类型：计数固定 BIGINT，求和/平均固定 DECIMAL，其余沿用原类型。
     *
     * @param agg 预计算聚合
     * @param sqlType 数据源列类型名
     * @return DDL 列类型
     */
    public static String measureColumnType(AggregateType agg, String sqlType) {
        if (agg == AggregateType.COUNT || agg == AggregateType.COUNT_DISTINCT) {
            return "BIGINT";
        }
        if (agg == AggregateType.SUM || agg == AggregateType.AVG) {
            return "DECIMAL(38,6)";
        }
        return BiExtractNames.columnType(sqlType);
    }

    /**
     * 编码清洗为表名后缀（小写、非字母数字下划线转下划线、去首尾下划线）。
     *
     * @param code 预聚合编码
     * @return 清洗后的后缀（可能为空串）
     */
    private static String sanitize(String code) {
        if (code == null || code.isBlank()) {
            return "";
        }
        String cleaned = code.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_]", "_")
                .replaceAll("_+", "_").replaceAll("^_|_$", "");
        if (cleaned.isEmpty()) {
            return "";
        }
        if (!Character.isLetter(cleaned.charAt(0)) && cleaned.charAt(0) != '_') {
            cleaned = "c" + cleaned;
        }
        return cleaned.length() > MAX_CODE_LENGTH ? cleaned.substring(0, MAX_CODE_LENGTH) : cleaned;
    }
}
