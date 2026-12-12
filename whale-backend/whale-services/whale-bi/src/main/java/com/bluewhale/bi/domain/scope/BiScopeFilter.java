package com.bluewhale.bi.domain.scope;

import com.bluewhale.bi.domain.exception.BiErrorCode;

import java.util.Collection;
import java.util.List;
import java.util.regex.Pattern;

/**
 * 行级范围条件：编译期追加到派生表 {@code bi_ds} 上的额外谓词。
 *
 * <p><b>为什么单独成对象</b>：范围条件的 SQL 片段与绑定参数必须成对出现，
 * 且绑定顺序固定为「租户参数 → 范围参数 → 图表过滤参数」。把顺序和拼接散在
 * 三条取数链路里，迟早出现参数错位（错位不是报错，而是把部门 ID 当租户查）。</p>
 *
 * <p><b>失败关闭</b>：{@link #deny(String)} 渲染为 {@code 1 = 0}，用于「用户范围无法
 * 映射到数据集范围列」的场景（如 SELF 用户查 DEPT 粒度数据集）。宁可查不到，
 * 也不返回比用户授权更宽的数据。</p>
 *
 * @author BlueWhale
 */
public final class BiScopeFilter {

    /** 派生表别名（与编译器、预览模板一致） */
    private static final String DERIVED_ALIAS = "bi_ds";

    /** MySQL 方言标识 */
    private static final String MYSQL = "MYSQL";

    /** 合法标识符（范围列来自数据集配置，仍按白名单二次校验） */
    private static final Pattern IDENTIFIER = Pattern.compile("^[A-Za-z_][A-Za-z0-9_]{0,63}$");

    /** 恒假谓词 */
    private static final String DENY_SQL = "1 = 0";

    /** 条件类型 */
    public enum Kind {
        /** 不追加条件（TENANT / ALL 数据集，或全量用户） */
        NONE,
        /** 等值条件（SELF：范围列 = 用户 ID） */
        EQUALS,
        /** 集合条件（DEPT：范围列 IN 可见部门） */
        IN,
        /** 恒假（无法映射到范围列） */
        DENY
    }

    /** 条件类型 */
    private final Kind kind;

    /** 范围列（NONE/DENY 为空） */
    private final String column;

    /** 绑定值（不可变） */
    private final List<Object> values;

    /** 摘要（用于渲染缓存键，避免不同用户共用缓存） */
    private final String digest;

    /**
     * 私有构造器：统一经工厂方法创建。
     *
     * @param kind 条件类型
     * @param column 范围列
     * @param values 绑定值
     * @param digest 摘要
     */
    private BiScopeFilter(Kind kind, String column, List<Object> values, String digest) {
        this.kind = kind;
        this.column = column;
        this.values = values;
        this.digest = digest;
    }

    /**
     * 不追加范围条件。
     *
     * @return 空条件
     */
    public static BiScopeFilter none() {
        return new BiScopeFilter(Kind.NONE, null, List.of(), "none");
    }

    /**
     * 恒假条件（失败关闭）。
     *
     * @param reason 原因（仅参与缓存摘要，不进入 SQL）
     * @return 恒假条件
     */
    public static BiScopeFilter deny(String reason) {
        return new BiScopeFilter(Kind.DENY, null, List.of(), "deny:" + reason);
    }

    /**
     * 等值条件。
     *
     * @param column 范围列
     * @param value 绑定值
     * @return 等值条件
     */
    public static BiScopeFilter equals(String column, Object value) {
        String validated = requireColumn(column);
        return new BiScopeFilter(Kind.EQUALS, validated, List.of(value),
                "eq:" + validated + ":" + value);
    }

    /**
     * 集合条件（空集合退化为恒假，避免生成 {@code IN ()} 语法错误）。
     *
     * @param column 范围列
     * @param values 绑定值集合
     * @return 集合条件
     */
    public static BiScopeFilter in(String column, Collection<?> values) {
        String validated = requireColumn(column);
        if (values == null || values.isEmpty()) {
            return deny("empty-scope");
        }
        List<Object> copy = List.copyOf(values);
        return new BiScopeFilter(Kind.IN, validated, copy,
                "in:" + validated + ":" + copy);
    }

    /**
     * 追加 SQL 片段（调用方保证前面已有 WHERE）。
     *
     * @param sql SQL 构建器
     * @param params 绑定参数（按出现顺序追加）
     * @param dialect SQL 方言（MYSQL / KINGBASE / POSTGRESQL）
     */
    public void append(StringBuilder sql, List<Object> params, String dialect) {
        switch (kind) {
            case NONE -> {
                return;
            }
            case DENY -> {
                sql.append(" AND ").append(DENY_SQL);
                return;
            }
            case EQUALS -> sql.append(" AND ").append(ref(dialect)).append(" = ?");
            case IN -> {
                sql.append(" AND ").append(ref(dialect)).append(" IN (");
                for (int index = 0; index < values.size(); index++) {
                    sql.append(index == 0 ? "?" : ", ?");
                }
                sql.append(')');
            }
        }
        params.addAll(values);
    }

    /**
     * 查询条件类型。
     *
     * @return 条件类型
     */
    public Kind getKind() {
        return kind;
    }

    /**
     * 查询绑定值。
     *
     * @return 不可变绑定值列表
     */
    public List<Object> getValues() {
        return values;
    }

    /**
     * 查询摘要（用于缓存键）。
     *
     * @return 摘要
     */
    public String digest() {
        return digest;
    }

    /**
     * 是否恒假条件。
     *
     * @return 恒假返回 true
     */
    public boolean denies() {
        return kind == Kind.DENY;
    }

    /**
     * 构建列引用。
     *
     * @param dialect SQL 方言
     * @return 列引用
     */
    private String ref(String dialect) {
        String quoted = MYSQL.equalsIgnoreCase(dialect) ? '`' + column + '`' : '"' + column + '"';
        return DERIVED_ALIAS + '.' + quoted;
    }

    /**
     * 校验范围列标识符。
     *
     * @param column 范围列
     * @return 校验后的范围列
     */
    private static String requireColumn(String column) {
        String trimmed = column == null ? "" : column.trim();
        if (!IDENTIFIER.matcher(trimmed).matches()) {
            throw BiErrorCode.exception(BiErrorCode.SCOPE_COLUMN_INVALID, trimmed);
        }
        return trimmed;
    }
}
