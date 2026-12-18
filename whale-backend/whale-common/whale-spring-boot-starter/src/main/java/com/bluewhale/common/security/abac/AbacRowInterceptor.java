package com.bluewhale.common.security.abac;

import com.bluewhale.auth.sdk.annotation.DataResource;
import lombok.extern.slf4j.Slf4j;
import net.sf.jsqlparser.JSQLParserException;
import net.sf.jsqlparser.expression.Expression;
import net.sf.jsqlparser.parser.CCJSqlParserUtil;
import net.sf.jsqlparser.schema.Table;
import net.sf.jsqlparser.statement.Statement;
import net.sf.jsqlparser.statement.select.FromItem;
import net.sf.jsqlparser.statement.select.Join;
import net.sf.jsqlparser.statement.select.PlainSelect;
import org.apache.ibatis.executor.statement.StatementHandler;
import org.apache.ibatis.mapping.BoundSql;
import org.apache.ibatis.plugin.Interceptor;
import org.apache.ibatis.plugin.Intercepts;
import org.apache.ibatis.plugin.Invocation;
import org.apache.ibatis.plugin.Signature;
import org.apache.ibatis.reflection.MetaObject;
import org.apache.ibatis.reflection.SystemMetaObject;

import java.sql.Connection;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * 数据策略行过滤 MyBatis 拦截器（ABAC-M3 / PEP）。
 *
 * <p>仅对显式登记在 {@code whale.abac.row.tables}（表名 → 数据资源键）的表的 SELECT 语句生效：
 * 在 {@link StatementHandler#prepare(Connection, Integer)} 阶段用 JSqlParser 解析 SQL，
 * 对命中的基表按 {@link AbacRowFilter} 计算行过滤条件，注入顶层 WHERE
 * （无权限行时注入 {@code 1 = 0}，多个表条件按 AND 合并，策略多条件按 OR 合并）。</p>
 *
 * <p>作用范围：顶层 {@link PlainSelect} 及其 JOIN 基表（含 MyBatis-Plus 分页的 COUNT 查询）；
 * 子查询 / UNION 不注入（由对象级 PEP 兜底）。非 HTTP 上下文（定时任务、内部调用）不注入；
 * SQL 解析失败时保留原 SQL 并告警（fail-open，不阻断业务查询，由对象级 PEP 兜底）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Intercepts(@Signature(type = StatementHandler.class, method = "prepare",
        args = {Connection.class, Integer.class}))
public class AbacRowInterceptor implements Interceptor {

    private final AbacRowFilter rowFilter;

    /** 表名（小写）→ 数据资源键 */
    private final Map<String, String> tableResources;

    /**
     * 构造行过滤拦截器
     *
     * @param rowFilter 行过滤判定器
     * @param tableResources 表名 → 数据资源键映射（键按小写归一化）
     */
    public AbacRowInterceptor(AbacRowFilter rowFilter, Map<String, String> tableResources) {
        this.rowFilter = rowFilter;
        this.tableResources = normalizeTables(tableResources);
    }

    /**
     * 拦截 StatementHandler#prepare，对登记的基表注入行过滤条件
     *
     * @param invocation 调用上下文
     * @return 原调用返回值
     * @throws Throwable 原调用异常
     */
    @Override
    public Object intercept(Invocation invocation) throws Throwable {
        if (!(invocation.getTarget() instanceof StatementHandler handler)) {
            return invocation.proceed();
        }
        AbacUserContext user = AbacRequestContext.currentUser();
        if (user == null) {
            return invocation.proceed();
        }
        BoundSql boundSql = handler.getBoundSql();
        String sql = boundSql.getSql();
        if (sql == null || sql.isBlank()) {
            return invocation.proceed();
        }
        String rewritten = rewrite(sql, user);
        if (rewritten != null && !rewritten.equals(sql)) {
            MetaObject metaObject = SystemMetaObject.forObject(boundSql);
            if (metaObject.hasSetter("sql")) {
                metaObject.setValue("sql", rewritten);
            }
        }
        return invocation.proceed();
    }

    /**
     * 改写 SQL：对登记基表的顶层 SELECT 注入行过滤条件
     *
     * @param sql 原始 SQL
     * @param user 主体上下文
     * @return 改写后的 SQL（无需改写时返回原 SQL）
     */
    String rewrite(String sql, AbacUserContext user) {
        if (tableResources.isEmpty() || !mentionsTarget(sql)) {
            return sql;
        }
        PlainSelect select = parseSelect(sql);
        if (select == null) {
            return sql;
        }
        List<String> conditions = new ArrayList<>();
        boolean denyAll = collectConditions(select, user, conditions);
        if (denyAll) {
            conditions = List.of("1 = 0");
        }
        if (conditions.isEmpty()) {
            return sql;
        }
        String conditionSql = "(" + String.join(" AND ", conditions) + ")";
        Expression existing = select.getWhere();
        String combinedSql = existing == null ? conditionSql : "(" + existing + ") AND " + conditionSql;
        Expression condition = parseCondition(combinedSql);
        if (condition == null) {
            return sql;
        }
        select.setWhere(condition);
        return select.toString();
    }

    /**
     * 判断 SQL 文本是否提及任一登记表（便宜的预过滤，避免无关 SQL 走解析）
     *
     * @param sql 原始 SQL
     * @return 提及返回 {@code true}
     */
    private boolean mentionsTarget(String sql) {
        String lower = sql.toLowerCase(Locale.ROOT);
        for (String table : tableResources.keySet()) {
            if (lower.contains(table)) {
                return true;
            }
        }
        return false;
    }

    /**
     * 解析 SQL 并取顶层 PlainSelect
     *
     * @param sql 原始 SQL
     * @return 顶层 PlainSelect；非查询/复合查询/解析失败返回 {@code null}
     */
    private static PlainSelect parseSelect(String sql) {
        Statement statement;
        try {
            statement = CCJSqlParserUtil.parse(sql);
        } catch (JSQLParserException | RuntimeException ex) {
            log.warn("[AbacRow] SQL 解析失败，跳过行过滤（fail-open）: {}", ex.getMessage());
            return null;
        }
        return statement instanceof PlainSelect select ? select : null;
    }

    /**
     * 收集各基表的行过滤条件
     *
     * @param select 顶层 SELECT
     * @param user 主体上下文
     * @param conditions 条件收集列表（输出参数）
     * @return 是否命中「拒绝全部行」
     */
    private boolean collectConditions(PlainSelect select, AbacUserContext user, List<String> conditions) {
        for (TableRef ref : collectTables(select)) {
            String resourceKey = tableResources.get(ref.tableName());
            if (resourceKey == null) {
                continue;
            }
            String qualifier = (ref.alias() != null ? ref.alias() : ref.tableName()) + ".";
            AbacRowFilter.RowDecision decision = rowFilter.decide(resourceKey, DataResource.READ, user, qualifier);
            if (decision.denied()) {
                log.debug("[AbacRow] 行过滤拒绝全部行: table={}, resource={}, userId={}, reason={}",
                        ref.tableName(), resourceKey, user.userId(), decision.reason());
                return true;
            }
            if (decision.restricted()) {
                conditions.add(decision.predicate());
            }
        }
        return false;
    }

    /**
     * 把条件 SQL 片段解析为表达式
     *
     * @param conditionSql 完整条件 SQL
     * @return 表达式；解析失败返回 {@code null}
     */
    private static Expression parseCondition(String conditionSql) {
        try {
            return CCJSqlParserUtil.parseCondExpression(conditionSql);
        } catch (JSQLParserException ex) {
            log.warn("[AbacRow] 行过滤条件解析失败，跳过注入（fail-open）: {}", ex.getMessage());
            return null;
        }
    }

    /**
     * 收集顶层查询的基表（FROM + JOIN）
     *
     * @param select 顶层 SELECT
     * @return 基表引用列表（子查询 / 表函数忽略）
     */
    private static List<TableRef> collectTables(PlainSelect select) {
        List<TableRef> refs = new ArrayList<>();
        addFromItem(select.getFromItem(), refs);
        List<Join> joins = select.getJoins();
        if (joins != null) {
            for (Join join : joins) {
                addFromItem(join.getFromItem(), refs);
            }
        }
        return refs;
    }

    /**
     * 把 FROM / JOIN 项中的基表加入列表
     *
     * @param item FROM 项
     * @param refs 基表引用列表
     */
    private static void addFromItem(FromItem item, List<TableRef> refs) {
        if (!(item instanceof Table table)) {
            return;
        }
        String name = table.getName();
        if (name == null || name.isBlank()) {
            return;
        }
        String alias = table.getAlias() == null ? null : table.getAlias().getName();
        refs.add(new TableRef(name.toLowerCase(Locale.ROOT), alias));
    }

    /**
     * 归一化表映射：表名去空白转小写，资源键去空白
     *
     * @param tables 原始映射
     * @return 归一化后的不可变映射
     */
    private static Map<String, String> normalizeTables(Map<String, String> tables) {
        Map<String, String> normalized = new java.util.LinkedHashMap<>();
        if (tables != null) {
            for (Map.Entry<String, String> entry : tables.entrySet()) {
                if (entry.getKey() == null || entry.getValue() == null) {
                    continue;
                }
                String table = entry.getKey().trim().toLowerCase(Locale.ROOT);
                String resource = AbacRequestContext.normalizeKey(entry.getValue());
                if (!table.isEmpty() && !resource.isEmpty()) {
                    normalized.put(table, resource);
                }
            }
        }
        return Map.copyOf(normalized);
    }

    /**
     * 基表引用
     *
     * @param tableName 表名（小写）
     * @param alias 表别名（可空）
     * @author BlueWhale
     */
    private record TableRef(String tableName, String alias) {
    }
}
