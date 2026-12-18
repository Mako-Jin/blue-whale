package com.bluewhale.agent.support.facts;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 接口权限索引：解析 auth 模块 Flyway 资源种子（{@code sys_resource} /
 * {@code sys_resource_permission}），按「服务 + 方法 + 路径」提供绑定权限码。
 *
 * <p>{@code @RequirePermission} 注解退场后，权限唯一真源为资源清单；本索引与
 * {@code scripts/security/perm_scan.py} 的资源种子解析口径保持一致（v2 优先兼容 v1，
 * 支持 {@code UPDATE sys_resource SET access_mode=...} 治理状态补丁）。</p>
 *
 * @author BlueWhale
 */
final class EndpointPermissionIndex {

    /** auth 模块 Flyway 资源种子相对路径 */
    private static final String MIGRATION_DIR = "whale-backend/whale-services/whale-service-auth/"
            + "whale-service-auth-starter/src/main/resources/db/migration";

    /** 资源行（v1：无 parent_key） */
    private static final Pattern RESOURCE_V1 = Pattern.compile(
            "SELECT\\s+'((?:[^']|'')*)'\\s+AS\\s+resource_key,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+resource_type,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+service_name,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+http_method,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+path_pattern,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+resource_name,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+access_mode,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+visibility",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL);

    /** 资源行（v2：含 parent_key，http_method 与 path_pattern 可为 NULL） */
    private static final Pattern RESOURCE_V2 = Pattern.compile(
            "SELECT\\s+'((?:[^']|'')*)'\\s+AS\\s+resource_key,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+resource_type,\\s*"
                    + "(NULL|'((?:[^']|'')*)')\\s+AS\\s+parent_key,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+service_name,\\s*"
                    + "(NULL|'((?:[^']|'')*)')\\s+AS\\s+http_method,\\s*"
                    + "(NULL|'((?:[^']|'')*)')\\s+AS\\s+path_pattern,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+resource_name,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+access_mode,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+visibility",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL);

    /** 资源权限绑定行 */
    private static final Pattern PERMISSION_ROW = Pattern.compile(
            "SELECT\\s+'((?:[^']|'')*)'\\s+AS\\s+resource_key,\\s*"
                    + "'((?:[^']|'')*)'\\s+AS\\s+perm_code",
            Pattern.CASE_INSENSITIVE | Pattern.DOTALL);

    /** 治理状态补丁（access_mode） */
    private static final Pattern UPDATE_MODE = Pattern.compile(
            "access_mode\\s*=\\s*'((?:[^']|'')*)'", Pattern.CASE_INSENSITIVE);

    /** 治理状态补丁（resource_key IN 列表） */
    private static final Pattern UPDATE_KEYS_IN = Pattern.compile(
            "resource_key\\s+IN\\s*\\(([^)]*)\\)", Pattern.CASE_INSENSITIVE);

    /** 治理状态补丁（单个 resource_key） */
    private static final Pattern UPDATE_KEY_EQ = Pattern.compile(
            "resource_key\\s*=\\s*'((?:[^']|'')*)'", Pattern.CASE_INSENSITIVE);

    /** SQL 字符串字面量 */
    private static final Pattern SQL_QUOTED = Pattern.compile("'((?:[^']|'')*)'");

    /** 路径变量（含正则约束，如 {@code {id:\d+}}） */
    private static final Pattern PATH_VARIABLE = Pattern.compile("\\{(\\w+):[^}]*}");

    /** INSERT sys_resource 语句 */
    private static final Pattern INSERT_RESOURCE = Pattern.compile(
            "INSERT\\s+INTO\\s+sys_resource\\s*\\(", Pattern.CASE_INSENSITIVE);

    /** INSERT sys_resource_permission 语句 */
    private static final Pattern INSERT_PERMISSION = Pattern.compile(
            "INSERT\\s+INTO\\s+sys_resource_permission", Pattern.CASE_INSENSITIVE);

    /** UPDATE sys_resource SET 语句 */
    private static final Pattern UPDATE_RESOURCE = Pattern.compile(
            "UPDATE\\s+sys_resource\\s+SET\\s+", Pattern.CASE_INSENSITIVE);

    /** 资源行（按 resource_key 归并治理状态与绑定权限码） */
    private final Map<String, ResourceRow> rows = new HashMap<>();

    /** 权限绑定（resource_key → 权限码集合） */
    private final Map<String, Set<String>> bindings = new HashMap<>();

    /** 治理状态补丁队列（在全部 INSERT 解析完成后统一应用） */
    private final List<AccessPatch> patches = new ArrayList<>();

    /** 查询索引：service|METHOD|normalizedPath → 资源行 */
    private final Map<String, ResourceRow> index = new HashMap<>();

    /**
     * 解析工作区内的 Flyway 资源种子并构建索引。
     *
     * @param repoRoot 仓库根目录
     * @return 接口权限索引（目录或文件缺失时为空索引）
     */
    static EndpointPermissionIndex load(Path repoRoot) {
        EndpointPermissionIndex result = new EndpointPermissionIndex();
        Path dir = repoRoot.resolve(MIGRATION_DIR);
        List<Path> files = FactFileSupport.walk(dir,
                path -> path.getFileName().toString().matches("V[0-9].*\\.sql"));
        for (Path file : files) {
            result.parseFile(FactFileSupport.read(file));
        }
        result.applyPatches();
        result.buildIndex();
        return result;
    }

    /**
     * 查询接口绑定的权限码。
     *
     * @param service 服务名
     * @param method  HTTP 方法
     * @param path    接口路径（可含 {@code v{version}} 或路径正则约束）
     * @return 权限码（多个以逗号连接）；非 PERMISSION 或未登记返回空串
     */
    String permissionFor(String service, String method, String path) {
        ResourceRow row = index.get(lookupKey(service, method, normalizePath(path)));
        if (row == null || !"PERMISSION".equalsIgnoreCase(row.accessMode)) {
            return "";
        }
        return String.join(",", row.permissions);
    }

    /**
     * 解析单个 SQL 文件。
     *
     * @param text SQL 文本
     */
    private void parseFile(String text) {
        if (!text.contains("sys_resource")) {
            return;
        }
        for (String statement : splitStatements(text)) {
            parseStatement(statement);
        }
    }

    /**
     * 解析单条 SQL 语句。
     *
     * @param statement SQL 语句
     */
    private void parseStatement(String statement) {
        if (INSERT_RESOURCE.matcher(statement).find()) {
            parseResourceRows(statement);
        } else if (INSERT_PERMISSION.matcher(statement).find()) {
            Matcher matcher = PERMISSION_ROW.matcher(statement);
            while (matcher.find()) {
                String key = unescape(matcher.group(1));
                String code = unescape(matcher.group(2));
                bindings.computeIfAbsent(key, ignored -> new TreeSet<>()).add(code);
            }
        } else if (UPDATE_RESOURCE.matcher(statement).find()) {
            parseUpdatePatch(statement);
        }
    }

    /**
     * 解析资源 INSERT 行（v2 优先，无匹配时回落 v1）。
     *
     * @param statement SQL 语句
     */
    private void parseResourceRows(String statement) {
        Matcher v2 = RESOURCE_V2.matcher(statement);
        boolean found = false;
        while (v2.find()) {
            found = true;
            String mode = unescape(v2.group(11));
            putRow(unescape(v2.group(1)), unescape(v2.group(5)),
                    sqlOptional(v2.group(6), v2.group(7)),
                    sqlOptional(v2.group(8), v2.group(9)), mode);
        }
        if (found) {
            return;
        }
        Matcher v1 = RESOURCE_V1.matcher(statement);
        while (v1.find()) {
            putRow(unescape(v1.group(1)), unescape(v1.group(3)), unescape(v1.group(4)),
                    unescape(v1.group(5)), unescape(v1.group(7)));
        }
    }

    /**
     * 记录一条资源行的定位信息。
     *
     * @param resourceKey 资源键
     * @param service     服务名
     * @param method      HTTP 方法
     * @param path        路径模板
     * @param accessMode  治理状态
     */
    private void putRow(String resourceKey, String service, String method, String path, String accessMode) {
        ResourceRow row = rows.computeIfAbsent(resourceKey, ignored -> new ResourceRow());
        row.service = service;
        row.method = method;
        row.path = path;
        row.accessMode = accessMode;
    }

    /**
     * 解析治理状态补丁语句。
     *
     * @param statement SQL 语句
     */
    private void parseUpdatePatch(String statement) {
        Matcher modeMatcher = UPDATE_MODE.matcher(statement);
        if (!modeMatcher.find()) {
            return;
        }
        String mode = unescape(modeMatcher.group(1));
        List<String> keys = new ArrayList<>();
        Matcher inMatcher = UPDATE_KEYS_IN.matcher(statement);
        if (inMatcher.find()) {
            Matcher quoted = SQL_QUOTED.matcher(inMatcher.group(1));
            while (quoted.find()) {
                keys.add(unescape(quoted.group(1)));
            }
        } else {
            Matcher eqMatcher = UPDATE_KEY_EQ.matcher(statement);
            if (eqMatcher.find()) {
                keys.add(unescape(eqMatcher.group(1)));
            }
        }
        patches.add(new AccessPatch(mode, keys));
    }

    /**
     * 应用全部治理状态补丁并归并权限绑定。
     */
    private void applyPatches() {
        for (AccessPatch patch : patches) {
            for (String key : patch.keys) {
                ResourceRow row = rows.get(key);
                if (row != null) {
                    row.accessMode = patch.mode;
                }
            }
        }
        for (Map.Entry<String, ResourceRow> entry : rows.entrySet()) {
            Set<String> codes = bindings.get(entry.getKey());
            if (codes != null) {
                entry.getValue().permissions.addAll(codes);
            }
        }
    }

    /**
     * 构建按「服务 + 方法 + 路径」查询的索引。
     */
    private void buildIndex() {
        for (ResourceRow row : rows.values()) {
            if (row.service == null || row.service.isEmpty() || row.method == null || row.method.isEmpty()
                    || row.path == null || row.path.isEmpty()) {
                continue;
            }
            index.putIfAbsent(lookupKey(row.service, row.method, normalizePath(row.path)), row);
        }
    }

    /**
     * 组装查询键。
     *
     * @param service 服务名
     * @param method  HTTP 方法
     * @param path    归一化路径
     * @return 查询键
     */
    private static String lookupKey(String service, String method, String path) {
        return service + "|" + method.toUpperCase(Locale.ROOT) + "|" + path;
    }

    /**
     * 归一化路径：版本占位符、路径变量正则约束与首斜杠。
     *
     * @param path 原始路径
     * @return 归一化路径
     */
    private static String normalizePath(String path) {
        String result = path.trim();
        if (result.isEmpty()) {
            return "";
        }
        result = result.replace("v{version}", "v1").replace("{version}", "1");
        result = PATH_VARIABLE.matcher(result).replaceAll("{$1}");
        if (!result.startsWith("/")) {
            result = "/" + result;
        }
        return result;
    }

    /**
     * 按分号切分 SQL 语句（感知单引号字符串）。
     *
     * @param text SQL 文本
     * @return 语句列表
     */
    private static List<String> splitStatements(String text) {
        List<String> statements = new ArrayList<>();
        StringBuilder buffer = new StringBuilder();
        boolean inQuote = false;
        int i = 0;
        int length = text.length();
        while (i < length) {
            char ch = text.charAt(i);
            if (inQuote) {
                buffer.append(ch);
                if (ch == '\'') {
                    if (i + 1 < length && text.charAt(i + 1) == '\'') {
                        buffer.append(text.charAt(i + 1));
                        i += 2;
                        continue;
                    }
                    inQuote = false;
                }
                i++;
                continue;
            }
            if (ch == '\'') {
                inQuote = true;
                buffer.append(ch);
            } else if (ch == ';') {
                statements.add(buffer.toString());
                buffer.setLength(0);
            } else {
                buffer.append(ch);
            }
            i++;
        }
        if (!buffer.toString().trim().isEmpty()) {
            statements.add(buffer.toString());
        }
        return statements;
    }

    /**
     * 还原 MySQL 字符串字面量转义。
     *
     * @param value 原始字面量内容
     * @return 还原后的值
     */
    private static String unescape(String value) {
        return value.replace("''", "'").replace("\\\\", "\\");
    }

    /**
     * 解析可空列（{@code NULL} 或字符串字面量）。
     *
     * @param raw   原始匹配（NULL 或带引号字面量）
     * @param inner 引号内内容
     * @return 列值；NULL 为空串
     */
    private static String sqlOptional(String raw, String inner) {
        if ("NULL".equalsIgnoreCase(raw)) {
            return "";
        }
        return unescape(inner);
    }

    /**
     * 资源行：定位信息与治理状态、绑定权限码。
     */
    private static final class ResourceRow {

        /** 服务名 */
        private String service = "";

        /** HTTP 方法 */
        private String method = "";

        /** 路径模板 */
        private String path = "";

        /** 治理状态 */
        private String accessMode = "";

        /** 绑定权限码 */
        private final Set<String> permissions = new HashSet<>();
    }

    /**
     * 治理状态补丁：目标状态与资源键列表。
     */
    private static final class AccessPatch {

        /** 目标治理状态 */
        private final String mode;

        /** 资源键列表 */
        private final List<String> keys;

        /**
         * 构造补丁。
         *
         * @param mode 目标治理状态
         * @param keys 资源键列表
         */
        private AccessPatch(String mode, List<String> keys) {
            this.mode = mode;
            this.keys = keys;
        }
    }
}
