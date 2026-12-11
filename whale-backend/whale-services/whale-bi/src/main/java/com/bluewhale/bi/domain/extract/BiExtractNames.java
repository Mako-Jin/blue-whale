package com.bluewhale.bi.domain.extract;

import com.bluewhale.bi.domain.exception.BiErrorCode;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 抽取宽表的命名、标识符与列类型规则（纯领域逻辑，不依赖框架）。
 *
 * <p><b>安全边界</b>：宽表名与列名都要拼进 DDL/DML，因此这里只放行
 * {@code ^[A-Za-z_][A-Za-z0-9_]{0,63}$} 的标识符；表名还必须带 {@code bi_ext_} 前缀，
 * 保证服务端只会 DROP 自己创建的宽表。列类型由数据源类型名映射到固定白名单，
 * 不把数据源返回的类型文本直接拼进 DDL。</p>
 *
 * @author BlueWhale
 */
public final class BiExtractNames {

    /** 宽表前缀（服务端只允许操作该前缀的表） */
    public static final String TABLE_PREFIX = "bi_ext_";

    /** 宽表名最大长度（MySQL 标识符上限 64） */
    private static final int MAX_TABLE_LENGTH = 64;

    /** 编码在表名中保留的最大长度 */
    private static final int MAX_CODE_LENGTH = 30;

    /** 合法标识符（表名 / 列名 / 水位字段） */
    private static final Pattern IDENTIFIER = Pattern.compile("^[A-Za-z_][A-Za-z0-9_]{0,63}$");

    /** 合法宽表名（全小写、以 bi_ext_ 开头） */
    private static final Pattern TABLE_NAME = Pattern.compile("^bi_ext_[a-z0-9_]{1,57}$");

    /** 日期时间水位格式（与 MySQL DATETIME 文本口径一致） */
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    /** 日期水位格式 */
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiExtractNames() {
    }

    /**
     * 生成宽表名：{@code bi_ext_<datasetId>_<编码截断>}。
     *
     * <p>带数据集主键可保证「不同租户同编码」也不会撞表；编码只做人类可读的后缀。</p>
     *
     * @param datasetId 数据集主键（必须已落库）
     * @param datasetCode 数据集编码
     * @return 宽表名
     * @throws com.bluewhale.common.core.exception.BizException 数据集主键为空
     */
    public static String tableName(Long datasetId, String datasetCode) {
        if (datasetId == null) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_TABLE_INVALID, "数据集尚未落库，无法生成宽表名");
        }
        String suffix = sanitize(datasetCode);
        String name = TABLE_PREFIX + datasetId + (suffix.isEmpty() ? "" : "_" + suffix);
        return name.length() > MAX_TABLE_LENGTH ? name.substring(0, MAX_TABLE_LENGTH) : name;
    }

    /**
     * 校验宽表名（必须带服务端前缀且为合法小写标识符）。
     *
     * @param table 宽表名
     * @return 校验后的宽表名
     * @throws com.bluewhale.common.core.exception.BizException 表名非法
     */
    public static String requireTable(String table) {
        if (table == null || !TABLE_NAME.matcher(table).matches()) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_TABLE_INVALID, "宽表名非法：" + table);
        }
        return table;
    }

    /**
     * 校验列名/水位字段标识符。
     *
     * @param identifier 标识符
     * @param label 用途（用于错误提示）
     * @return 校验后的标识符
     * @throws com.bluewhale.common.core.exception.BizException 标识符非法
     */
    public static String requireIdentifier(String identifier, String label) {
        if (identifier == null || !IDENTIFIER.matcher(identifier).matches()) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_FIELD_INVALID,
                    label + " 必须是字母开头的合法列名：" + identifier);
        }
        return identifier;
    }

    /**
     * 校验字段列表的列名全部可用作宽表列。
     *
     * @param keys 列名列表
     * @throws com.bluewhale.common.core.exception.BizException 存在非法列名
     */
    public static void requireColumns(List<String> keys) {
        if (keys == null || keys.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_FIELD_INVALID, "数据集没有可抽取的字段");
        }
        for (String key : keys) {
            requireIdentifier(key, "字段");
        }
    }

    /**
     * 数据源类型名映射为宽表列类型（白名单）。
     *
     * @param sqlType 数据源列类型名（如 VARCHAR / DECIMAL / DATETIME）
     * @return DDL 列类型
     */
    public static String columnType(String sqlType) {
        String type = sqlType == null ? "" : sqlType.trim().toUpperCase(Locale.ROOT);
        String numeric = numericColumnType(type);
        if (numeric != null) {
            return numeric;
        }
        String temporal = temporalColumnType(type);
        if (temporal != null) {
            return temporal;
        }
        if (type.contains("TEXT") || type.contains("BLOB") || type.contains("JSON")
                || type.contains("CLOB")) {
            return "TEXT";
        }
        return "VARCHAR(1024)";
    }

    /**
     * 数值与布尔类型映射。
     *
     * @param type 大写类型名
     * @return 列类型；非数值返回 {@code null}
     */
    private static String numericColumnType(String type) {
        if (type.contains("TINYINT")) {
            return "TINYINT";
        }
        if (type.contains("SMALLINT")) {
            return "SMALLINT";
        }
        if (type.contains("BIGINT")) {
            return "BIGINT";
        }
        if (type.contains("INT")) {
            return "BIGINT";
        }
        if (type.contains("DECIMAL") || type.contains("NUMERIC") || type.contains("NUMBER")) {
            return "DECIMAL(38,6)";
        }
        if (type.contains("DOUBLE") || type.contains("FLOAT") || type.contains("REAL")) {
            return "DOUBLE";
        }
        if (type.contains("BIT") || type.contains("BOOL")) {
            return "TINYINT";
        }
        return null;
    }

    /**
     * 时间类型映射。
     *
     * @param type 大写类型名
     * @return 列类型；非时间返回 {@code null}
     */
    private static String temporalColumnType(String type) {
        if (type.contains("DATETIME") || type.contains("TIMESTAMP")) {
            return "DATETIME(3)";
        }
        if (type.contains("DATE")) {
            return "DATE";
        }
        if (type.contains("TIME")) {
            return "TIME";
        }
        return null;
    }

    /**
     * 判断类型名是否为数值列（对账取合计时只接受数值度量）。
     *
     * @param sqlType 数据源列类型名
     * @return 数值类型返回 {@code true}
     */
    public static boolean isNumeric(String sqlType) {
        String type = sqlType == null ? "" : sqlType.trim().toUpperCase(Locale.ROOT);
        return type.contains("INT") || type.contains("DECIMAL") || type.contains("NUMERIC")
                || type.contains("NUMBER") || type.contains("DOUBLE") || type.contains("FLOAT")
                || type.contains("REAL");
    }

    /**
     * 水位值转稳定文本（用于宽表比较与日志展示）。
     *
     * @param value 源库返回的水位列值
     * @return 文本水位；空值返回 {@code null}
     */
    public static String watermarkText(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof LocalDateTime dateTime) {
            return DATE_TIME.format(dateTime);
        }
        if (value instanceof OffsetDateTime offsetDateTime) {
            return DATE_TIME.format(offsetDateTime.toLocalDateTime());
        }
        if (value instanceof java.sql.Timestamp timestamp) {
            return DATE_TIME.format(timestamp.toLocalDateTime());
        }
        if (value instanceof java.sql.Date date) {
            return DATE.format(date.toLocalDate());
        }
        if (value instanceof LocalDate date) {
            return DATE.format(date);
        }
        if (value instanceof LocalTime time) {
            return time.toString();
        }
        if (value instanceof BigDecimal decimal) {
            return decimal.toPlainString();
        }
        return String.valueOf(value);
    }

    /**
     * 编码清洗为表名后缀（小写、非字母数字下划线转下划线、去首尾下划线）。
     *
     * @param code 数据集编码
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
