package com.bluewhale.common.security.abac;

import lombok.extern.slf4j.Slf4j;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 数据策略行过滤条件解析器（ABAC-M3）。
 *
 * <p>策略 {@code conditionJson} 形如 {@code {"field":"owner_id","op":"EQ","value":"$user.userId"}}
 * 或 {@code {"field":"dept_id","op":"IN","value":["$user.deptId"]}}。解析后把占位符替换为当前主体
 * 上下文中的值并渲染为可安全拼入 SQL 的谓词片段（字段名与操作符走白名单，字符串字面量做转义，
 * 纯数字占位符按数字输出）。</p>
 *
 * <p>约定：字段名仅允许 {@code [A-Za-z_][A-Za-z0-9_]*}，操作符仅支持 {@code EQ / NE / IN}，
 * 占位符仅支持 {@code $user.userId / $user.deptId / $user.tenantId}。条件不合法或占位符取值为空时
 * 视为「无匹配行」（不满足），由调用方决定按 fail-closed 处理。</p>
 *
 * @author BlueWhale
 */
@Slf4j
final class AbacRowCondition {

    /** 条件解析用 JsonMapper（线程安全） */
    private static final JsonMapper JSON = JsonMapper.builder().build();

    /** 合法字段名 */
    private static final Pattern FIELD_PATTERN = Pattern.compile("^[A-Za-z_][A-Za-z0-9_]*$");

    /** 数字字面量（用于决定占位符取值是否按数字输出） */
    private static final Pattern NUMBER_PATTERN = Pattern.compile("^-?\\d+(\\.\\d+)?$");

    /** 占位符前缀 */
    private static final String PLACEHOLDER_PREFIX = "$user.";

    /**
     * 私有构造器：工具类，禁止实例化。
     */
    private AbacRowCondition() {
    }

    /**
     * 解析条件并生成带列前缀的 SQL 谓词
     *
     * @param conditionJson 策略条件 JSON
     * @param qualifier 列限定前缀（如 {@code t.}；无别名时为空串）
     * @param user 当前主体上下文
     * @return 解析结果（{@code satisfied=false} 表示条件不成立 / 不合法）
     */
    static Result resolve(String conditionJson, String qualifier, AbacUserContext user) {
        if (conditionJson == null || conditionJson.isBlank()) {
            return Result.unsatisfied();
        }
        JsonNode root;
        try {
            root = JSON.readTree(conditionJson);
        } catch (RuntimeException ex) {
            log.warn("[AbacRow] conditionJson 解析失败: {}", conditionJson, ex);
            return Result.unsatisfied();
        }
        if (root == null || !root.isObject()) {
            log.warn("[AbacRow] conditionJson 非对象: {}", conditionJson);
            return Result.unsatisfied();
        }
        String field = text(root.get("field"));
        if (field == null || !FIELD_PATTERN.matcher(field).matches()) {
            log.warn("[AbacRow] 非法行过滤字段: {}", conditionJson);
            return Result.unsatisfied();
        }
        String op = text(root.get("op"));
        if (op == null) {
            log.warn("[AbacRow] 缺少行过滤操作符: {}", conditionJson);
            return Result.unsatisfied();
        }
        JsonNode valueNode = root.get("value");
        if (valueNode == null || valueNode.isNull()) {
            return Result.unsatisfied();
        }
        String column = qualifier + field;
        return switch (op.trim().toUpperCase(Locale.ROOT)) {
            case "EQ", "NE" -> resolveSingle(column, op.trim().toUpperCase(Locale.ROOT), valueNode, user);
            case "IN" -> resolveIn(column, valueNode, user);
            default -> {
                log.warn("[AbacRow] 不支持的行过滤操作符: {} ({})", op, conditionJson);
                yield Result.unsatisfied();
            }
        };
    }

    /**
     * 解析单值比较（EQ / NE）
     *
     * @param column 列表达式（含限定前缀）
     * @param op 操作符（EQ / NE）
     * @param valueNode 取值节点
     * @param user 主体上下文
     * @return 解析结果
     */
    private static Result resolveSingle(String column, String op, JsonNode valueNode, AbacUserContext user) {
        String literal;
        if (valueNode.isArray()) {
            if (valueNode.size() != 1) {
                return Result.unsatisfied();
            }
            literal = renderLiteral(valueNode.get(0), user);
        } else {
            literal = renderLiteral(valueNode, user);
        }
        if (literal == null) {
            return Result.unsatisfied();
        }
        String operator = "EQ".equals(op) ? " = " : " <> ";
        return Result.satisfied(column + operator + literal);
    }

    /**
     * 解析集合包含（IN）
     *
     * @param column 列表达式（含限定前缀）
     * @param valueNode 取值节点（数组或单值）
     * @param user 主体上下文
     * @return 解析结果
     */
    private static Result resolveIn(String column, JsonNode valueNode, AbacUserContext user) {
        List<String> literals = new ArrayList<>();
        if (valueNode.isArray()) {
            for (JsonNode item : valueNode.values()) {
                String literal = renderLiteral(item, user);
                if (literal != null) {
                    literals.add(literal);
                }
            }
        } else {
            String literal = renderLiteral(valueNode, user);
            if (literal != null) {
                literals.add(literal);
            }
        }
        if (literals.isEmpty()) {
            return Result.unsatisfied();
        }
        return Result.satisfied(column + " IN (" + String.join(", ", literals) + ")");
    }

    /**
     * 把取值节点渲染为 SQL 字面量
     *
     * @param node 取值节点（字符串/数字/布尔）
     * @param user 主体上下文
     * @return SQL 字面量；占位符取值缺失或类型不支持时返回 {@code null}
     */
    private static String renderLiteral(JsonNode node, AbacUserContext user) {
        if (node == null || node.isNull()) {
            return null;
        }
        if (node.isNumber() || node.isBoolean()) {
            return node.toString();
        }
        if (!node.isString()) {
            return null;
        }
        String text = node.stringValue();
        if (text.startsWith(PLACEHOLDER_PREFIX)) {
            String resolved = resolvePlaceholder(text.substring(PLACEHOLDER_PREFIX.length()), user);
            if (resolved == null || resolved.isBlank()) {
                return null;
            }
            return NUMBER_PATTERN.matcher(resolved).matches() ? resolved : quote(resolved);
        }
        return quote(text);
    }

    /**
     * 解析主体占位符
     *
     * @param name 占位符名（userId / deptId / tenantId）
     * @param user 主体上下文
     * @return 取值；未知占位符或缺失返回 {@code null}
     */
    private static String resolvePlaceholder(String name, AbacUserContext user) {
        if (user == null) {
            return null;
        }
        return switch (name) {
            case "userId" -> user.userId();
            case "deptId" -> user.deptId();
            case "tenantId" -> user.tenantId();
            default -> null;
        };
    }

    /**
     * 字符串字面量转义：单引号双写、反斜杠双写
     *
     * @param value 原始字符串
     * @return 单引号包裹的 SQL 字面量
     */
    static String quote(String value) {
        String escaped = value.replace("\\", "\\\\").replace("'", "''");
        return "'" + escaped + "'";
    }

    /**
     * 取文本节点值
     *
     * @param node 节点
     * @return 字符串；非字符串节点返回 {@code null}
     */
    private static String text(JsonNode node) {
        if (node == null || !node.isString()) {
            return null;
        }
        String value = node.stringValue();
        return value == null || value.isBlank() ? null : value.trim();
    }

    /**
     * 条件解析结果
     *
     * @param satisfied 条件是否成立（false 表示无匹配行）
     * @param predicate SQL 谓词片段（成立时非空）
     * @author BlueWhale
     */
    record Result(boolean satisfied, String predicate) {

        /**
         * 构造成立结果
         *
         * @param predicate SQL 谓词
         * @return 成立结果
         */
        static Result satisfied(String predicate) {
            return new Result(true, predicate);
        }

        /**
         * 构造不成立结果
         *
         * @return 不成立结果
         */
        static Result unsatisfied() {
            return new Result(false, null);
        }
    }
}
