package com.bluewhale.bi.domain.sql;

import com.bluewhale.bi.domain.exception.BiErrorCode;
import net.sf.jsqlparser.JSQLParserException;
import net.sf.jsqlparser.parser.CCJSqlParserUtil;
import net.sf.jsqlparser.statement.Statement;
import net.sf.jsqlparser.statement.Statements;
import net.sf.jsqlparser.statement.select.ParenthesedSelect;
import net.sf.jsqlparser.statement.select.PlainSelect;
import net.sf.jsqlparser.statement.select.Select;

import java.util.List;
import java.util.Locale;

/**
 * 数据集 SQL 守卫：AST 白名单 + 结果列租户约束。
 *
 * <p><b>为什么必须做</b>：数据集 SQL 是「能读业务库」的后门，任何一次放行都等于把
 * 只读账号的权限交给写 SQL 的人。因此这里只允许<b>恰好一条 SELECT</b>，并在文本层
 * 先剔除注释与字符串字面量，再做危险片段扫描——避免关键字藏在注释里绕过，也避免
 * 字符串里出现 {@code 'SLEEP('} 被误杀。</p>
 *
 * <p><b>拒绝清单</b>：DML/DDL、多语句、{@code ?} 占位参数（M0 未支持命名参数绑定）、
 * {@code INTO OUTFILE} / {@code INTO DUMPFILE} / {@code LOAD_FILE} / {@code LOAD DATA}、
 * {@code FOR UPDATE}、系统库（{@code information_schema} / {@code mysql.} /
 * {@code performance_schema} / {@code sys.}）、{@code SLEEP(} / {@code BENCHMARK(}、
 * 顶层 {@code ORDER BY} / {@code LIMIT} / {@code OFFSET}。</p>
 *
 * <p>顶层排序与分页交给编译层：数据集自己写死 {@code LIMIT} 会让图表分页与聚合失效。</p>
 *
 * @author BlueWhale
 */
public final class BiSqlGuard {

    /** 结果列必须包含的默认租户列 */
    public static final String DEFAULT_TENANT_COLUMN = "tenant_id";

    /** 危险片段（对「去注释、去字面量、压缩空白、转大写」后的文本匹配） */
    private static final List<String> FORBIDDEN_FRAGMENTS = List.of(
            "INTO OUTFILE",
            "INTO DUMPFILE",
            "LOAD_FILE",
            "LOAD DATA",
            "FOR UPDATE",
            "FOR SHARE",
            "INFORMATION_SCHEMA",
            "PERFORMANCE_SCHEMA",
            "MYSQL.",
            "SYS.",
            "SLEEP(",
            "BENCHMARK(");

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private BiSqlGuard() {
    }

    /**
     * 校验数据集 SQL 并返回解析后的顶层 SELECT。
     *
     * @param sql 数据集 SQL
     * @return 解析后的顶层 SELECT（供调用方拼接只读查询模板）
     * @throws com.bluewhale.common.core.exception.BizException 校验不通过
     */
    public static Select validate(String sql) {
        if (sql == null || sql.isBlank()) {
            throw BiErrorCode.exception(BiErrorCode.SQL_INVALID, "SQL 不能为空");
        }
        // MySQL 可执行注释（/*! ... */）会被数据库执行，但普通解析器会当注释忽略；
        // 必须在归一化前直接拒绝，避免 SLEEP/系统库等片段藏在其中绕过文本白名单。
        if (sql.contains("/*!")) {
            throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "禁止使用 MySQL 可执行注释 /*! ... */");
        }
        String normalized = normalize(sql);
        ensureSingleStatement(normalized);
        if (normalized.indexOf('?') >= 0) {
            throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN,
                    "M0 暂不支持 ? 占位参数，请直接书写字面量或改用数据集参数定义");
        }
        for (String fragment : FORBIDDEN_FRAGMENTS) {
            if (containsFragment(normalized, fragment)) {
                throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "禁止出现 " + fragment.trim());
            }
        }
        Statement statement = parseSingleStatement(sql);
        if (!(statement instanceof Select select)) {
            throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "只允许单条 SELECT 查询");
        }
        ensureTopLevelConstraints(select);
        return select;
    }

    /**
     * 校验结果列包含租户列。
     *
     * <p>字段发现的列标签由数据库返回，因此这条校验不受 SQL 写法（别名、{@code *}）影响，
     * 是「租户强制注入」的最终兜底。</p>
     *
     * @param columnLabels 结果集列标签
     * @param tenantColumn 声明的租户列；为空时取 {@value #DEFAULT_TENANT_COLUMN}
     * @throws com.bluewhale.common.core.exception.BizException 列缺失
     */
    public static void requireTenantColumn(List<String> columnLabels, String tenantColumn) {
        String target = tenantColumn == null || tenantColumn.isBlank()
                ? DEFAULT_TENANT_COLUMN : tenantColumn.trim();
        if (columnLabels != null) {
            for (String label : columnLabels) {
                if (label != null && label.equalsIgnoreCase(target)) {
                    return;
                }
            }
        }
        throw BiErrorCode.exception(BiErrorCode.SQL_TENANT_COLUMN_MISSING,
                "结果列必须包含 " + target + "，用于强制租户隔离");
    }

    /**
     * 去掉 SQL 末尾的分号与空白，便于嵌入派生表。
     *
     * @param sql 原始 SQL
     * @return 去掉尾部分号的 SQL
     */
    public static String stripTrailingSemicolon(String sql) {
        String trimmed = sql == null ? "" : sql.strip();
        while (trimmed.endsWith(";")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1).strip();
        }
        return trimmed;
    }

    /**
     * 解析为单条语句。
     *
     * @param sql 原始 SQL
     * @return 唯一语句
     * @throws com.bluewhale.common.core.exception.BizException 语法错误或多语句
     */
    private static Statement parseSingleStatement(String sql) {
        try {
            Statements statements = CCJSqlParserUtil.parseStatements(sql);
            List<Statement> parsed = statements.getStatements();
            if (parsed == null || parsed.size() != 1) {
                throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "只允许单条 SQL 语句");
            }
            return parsed.get(0);
        } catch (JSQLParserException exception) {
            throw BiErrorCode.exception(BiErrorCode.SQL_INVALID, exception.getMessage());
        }
    }

    /**
     * 校验归一化文本中只有一个语句。
     *
     * @param normalized 去注释、去字面量后的文本
     * @throws com.bluewhale.common.core.exception.BizException 存在多语句
     */
    private static void ensureSingleStatement(String normalized) {
        String body = stripTrailingSemicolon(normalized);
        if (body.indexOf(';') >= 0) {
            throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "只允许单条 SQL 语句");
        }
    }

    /**
     * 校验顶层 SELECT 的结构约束（不递归子查询：派生表内的排序分页是合法的）。
     *
     * @param select 顶层 SELECT
     * @throws com.bluewhale.common.core.exception.BizException 命中约束
     */
    private static void ensureTopLevelConstraints(Select select) {
        Select current = select;
        while (current instanceof ParenthesedSelect parenthesed && parenthesed.getSelect() != null) {
            current = parenthesed.getSelect();
        }
        if (current.getOrderByElements() != null && !current.getOrderByElements().isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "禁止在数据集 SQL 顶层写 ORDER BY");
        }
        if (current.getLimit() != null) {
            throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "禁止在数据集 SQL 顶层写 LIMIT");
        }
        if (current.getOffset() != null) {
            throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "禁止在数据集 SQL 顶层写 OFFSET");
        }
        if (current.getForMode() != null || current.getForUpdateTable() != null) {
            throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "禁止 FOR UPDATE / FOR SHARE 加锁读");
        }
        if (current instanceof PlainSelect plainSelect
                && plainSelect.getIntoTables() != null && !plainSelect.getIntoTables().isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.SQL_FORBIDDEN, "禁止 SELECT ... INTO 写表");
        }
    }

    /**
     * 文本归一化：剔除注释与字符串字面量，压缩空白并转大写。
     *
     * @param sql 原始 SQL
     * @return 归一化文本
     */
    private static String normalize(String sql) {
        StringBuilder out = new StringBuilder(sql.length());
        int index = 0;
        while (index < sql.length()) {
            char ch = sql.charAt(index);
            if (ch == '\'' || ch == '"') {
                index = appendLiteral(sql, index, ch, out);
            } else if (ch == '`') {
                index = appendQuotedIdentifier(sql, index, out);
            } else if (isLineCommentStart(sql, index)) {
                index = appendLineComment(sql, index, out);
            } else if (isBlockCommentStart(sql, index)) {
                index = appendBlockComment(sql, index, out);
            } else if (Character.isWhitespace(ch)) {
                index = appendWhitespace(sql, index, out);
            } else {
                out.append(Character.toUpperCase(ch));
                index++;
            }
        }
        return out.toString().strip();
    }

    /**
     * 追加字符串字面量占位，避免字面量里的关键字触发片段扫描。
     *
     * @param sql SQL 原文
     * @param start 起始引号下标
     * @param quote 引号字符
     * @param out 归一化输出
     * @return 字面量之后的下标
     */
    private static int appendLiteral(String sql, int start, char quote, StringBuilder out) {
        out.append(' ');
        return skipQuoted(sql, start, quote);
    }

    /**
     * 追加反引号标识符内容（去掉引号），避免 {@code `sys`.`tables`}、
     * {@code `SLEEP`(3)} 因引号插在关键字中间而绕过片段匹配。
     *
     * @param sql SQL 原文
     * @param start 起始反引号下标
     * @param out 归一化输出
     * @return 标识符之后的下标
     */
    private static int appendQuotedIdentifier(String sql, int start, StringBuilder out) {
        int end = start + 1;
        while (end < sql.length()) {
            if (sql.charAt(end) == '`') {
                if (end + 1 < sql.length() && sql.charAt(end + 1) == '`') {
                    end += 2;
                    continue;
                }
                break;
            }
            end++;
        }
        int contentEnd = Math.min(end, sql.length());
        // 不补空格：让 `SLEEP`(3) 归一化为 SLEEP(3)、`sys`.`tables` 归一化为 SYS.TABLES，
        // 否则引号/空格会把关键字切断，绕过片段匹配。
        out.append(sql.substring(start + 1, contentEnd).toUpperCase(Locale.ROOT));
        return Math.min(end + 1, sql.length());
    }

    /**
     * 判断是否为行注释起点（{@code #} 或 {@code --}）。
     *
     * @param sql SQL 原文
     * @param index 当前下标
     * @return 命中返回 {@code true}
     */
    private static boolean isLineCommentStart(String sql, int index) {
        return sql.charAt(index) == '#' || (sql.charAt(index) == '-'
                && index + 1 < sql.length() && sql.charAt(index + 1) == '-');
    }

    /**
     * 判断是否为块注释起点（{@code /*}）。
     *
     * @param sql SQL 原文
     * @param index 当前下标
     * @return 命中返回 {@code true}
     */
    private static boolean isBlockCommentStart(String sql, int index) {
        return sql.charAt(index) == '/' && index + 1 < sql.length() && sql.charAt(index + 1) == '*';
    }

    /**
     * 追加行注释占位。
     *
     * @param sql SQL 原文
     * @param start 注释起始下标
     * @param out 归一化输出
     * @return 行尾之后的下标
     */
    private static int appendLineComment(String sql, int start, StringBuilder out) {
        out.append(' ');
        return skipLineComment(sql, start);
    }

    /**
     * 追加块注释占位。
     *
     * @param sql SQL 原文
     * @param start 注释起始下标
     * @param out 归一化输出
     * @return 注释结束之后的下标
     */
    private static int appendBlockComment(String sql, int start, StringBuilder out) {
        out.append(' ');
        return skipBlockComment(sql, start);
    }

    /**
     * 追加连续空白占位。
     *
     * @param sql SQL 原文
     * @param start 空白起始下标
     * @param out 归一化输出
     * @return 连续空白之后的下标
     */
    private static int appendWhitespace(String sql, int start, StringBuilder out) {
        int index = start;
        while (index < sql.length() && Character.isWhitespace(sql.charAt(index))) {
            index++;
        }
        out.append(' ');
        return index;
    }

    /**
     * 判断归一化文本是否包含片段，且片段左侧是标识符边界。
     *
     * <p>避免 {@code analysis.} 里的 {@code sys.}、{@code mysleep(} 里的 {@code sleep(}
     * 这类子串误杀。</p>
     *
     * @param text 归一化文本（已转大写）
     * @param fragment 待查片段（大写）
     * @return 命中返回 {@code true}
     */
    private static boolean containsFragment(String text, String fragment) {
        int from = 0;
        while (from <= text.length() - fragment.length()) {
            int at = text.indexOf(fragment, from);
            if (at < 0) {
                return false;
            }
            if (at == 0 || !isIdentifierChar(text.charAt(at - 1))) {
                return true;
            }
            from = at + 1;
        }
        return false;
    }

    /**
     * 判断字符是否属于标识符字符集。
     *
     * @param ch 字符
     * @return 字母、数字或下划线返回 {@code true}
     */
    private static boolean isIdentifierChar(char ch) {
        return Character.isLetterOrDigit(ch) || ch == '_' || ch == '$';
    }

    /**
     * 跳过一段引号包裹的字面量。
     *
     * @param sql SQL 原文
     * @param start 起始引号下标
     * @param quote 引号字符
     * @return 字面量之后的下标
     */
    private static int skipQuoted(String sql, int start, char quote) {
        int index = start + 1;
        while (index < sql.length()) {
            char ch = sql.charAt(index);
            if (ch == '\\' && index + 1 < sql.length()) {
                index += 2;
                continue;
            }
            if (ch == quote) {
                if (index + 1 < sql.length() && sql.charAt(index + 1) == quote) {
                    index += 2;
                    continue;
                }
                return index + 1;
            }
            index++;
        }
        return index;
    }

    /**
     * 跳过一次行注释。
     *
     * @param sql SQL 原文
     * @param start 注释起始下标
     * @return 行尾之后的下标
     */
    private static int skipLineComment(String sql, int start) {
        int index = start;
        while (index < sql.length() && sql.charAt(index) != '\n') {
            index++;
        }
        return index;
    }

    /**
     * 跳过一次块注释。
     *
     * @param sql SQL 原文
     * @param start 注释起始下标
     * @return 注释结束之后的下标
     */
    private static int skipBlockComment(String sql, int start) {
        int end = sql.indexOf("*/", start + 2);
        return end < 0 ? sql.length() : end + 2;
    }
}
