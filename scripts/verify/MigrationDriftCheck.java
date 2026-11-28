import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * 迁移漂移核查：磁盘上的 {@code V*.sql} 与真库 {@code flyway_schema_history} 是否一致。
 *
 * <p>为什么需要它：Flyway 只在<b>服务启动</b>时把迁移应用到库里。本地开发常出现三种偏差，
 * 三种都「代码全绿、库是坏的」：</p>
 * <ol>
 *   <li><b>迁移写了、库没升</b>（pending）——服务没重启过、或镜像还是旧的。表现是接口报
 *       {@code Unknown column}，而单测/门禁一切正常。2026-11-28 实测：本机开发库在
 *       auth/pay/file/form/message 等 13 个模块上落后 60+ 个版本，其中就包括「代码引用、
 *       库里从未播种」的权限码（V48/V49）。</li>
 *   <li><b>库升了、文件被删</b>（orphan）——历史迁移被清理或改名。Flyway 的
 *       {@code validate-on-migrate} 会以「Detected applied migration not resolved locally」
 *       拒绝启动，服务直接起不来。</li>
 *   <li><b>失败残留</b>（failed）——迁移中途失败留下 {@code success=0} 的记录，之后每次启动
 *       都会报 {@code Validate failed: detected failed migration}，必须 {@code flyway repair} 才能继续。</li>
 * </ol>
 *
 * <p>用法（仓库根执行，JDK 单文件源码启动；驱动 jar 取自 ~/.m2 的 mysql-connector-j）：</p>
 * <pre>
 *   DB_USER=root DB_PWD=*** java -cp &lt;mysql-connector-j.jar&gt; \
 *       scripts/verify/MigrationDriftCheck.java
 *   ... --host=127.0.0.1 --port=3306   连接地址（默认本机 3306）
 *   ... --backend=whale-backend        后端根目录（默认 whale-backend）
 *   ... --json                         机器可读输出
 * </pre>
 *
 * <p>退出码：0 = 无漂移；1 = 有漂移（pending / orphan / failed）或一个模块都没扫到；
 * 2 = 用法错误或连不上库。</p>
 *
 * <p><b>不要挂 CI</b>：CI 里没有开发库，这门禁只能在本机/联调环境手动跑，与
 * {@code scripts/security/AuditDbGrantCheck.java} 同类。它的价值在「实机冒烟之前先看一眼」，
 * 而不是替代 Flyway 自身。</p>
 *
 * @author BlueWhale
 */
public class MigrationDriftCheck {

    /** 迁移文件命名：V1__xxx.sql（版本号允许带下划线的多段，这里只取首段整数）。 */
    private static final Pattern MIGRATION_FILE = Pattern.compile("^V(\\d+)__.*\\.sql$");

    /** 从 application.yml 里取库名；一个模块只认第一个出现的库名。 */
    private static final Pattern DATABASE_NAME = Pattern.compile("bluewhale_[a-z0-9_]+");

    public static void main(String[] args) {
        Map<String, String> opts = parseArgs(args);
        if (opts.containsKey("help")) {
            System.out.println("用法: DB_USER=.. DB_PWD=.. java -cp <mysql-connector-j.jar> "
                    + "scripts/verify/MigrationDriftCheck.java [--host=127.0.0.1] [--port=3306] "
                    + "[--backend=whale-backend] [--json]");
            return;
        }
        String host = opts.getOrDefault("host", "127.0.0.1");
        String port = opts.getOrDefault("port", "3306");
        Path backend = Paths.get(opts.getOrDefault("backend", "whale-backend"));
        boolean json = opts.containsKey("json");
        String user = System.getenv("DB_USER");
        String pwd = System.getenv("DB_PWD");
        if (user == null || pwd == null) {
            System.err.println("缺少 DB_USER / DB_PWD 环境变量");
            System.exit(2);
            return;
        }
        if (!Files.isDirectory(backend)) {
            System.err.println("后端目录不存在: " + backend.toAbsolutePath());
            System.exit(2);
            return;
        }

        List<Module> modules = discoverModules(backend);
        if (modules.isEmpty()) {
            // 零对象守卫：扫不到模块时不能「无漂移」通过
            System.err.println("FAIL 一个模块都没扫到（迁移目录或 application.yml 路径变了？）");
            System.exit(1);
            return;
        }

        String url = "jdbc:mysql://" + host + ":" + port
                + "/?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai"
                + "&useSSL=false&allowPublicKeyRetrieval=true";
        List<Module> drifted = new ArrayList<>();
        try (Connection conn = DriverManager.getConnection(url, user, pwd)) {
            for (Module m : modules) {
                inspect(conn, m);
                if (m.hasDrift()) {
                    drifted.add(m);
                }
            }
        } catch (SQLException e) {
            System.err.println("连接失败: " + e.getMessage());
            System.exit(2);
            return;
        }

        if (json) {
            printJson(modules, drifted);
        } else {
            printHuman(modules, drifted);
        }
        System.exit(drifted.isEmpty() ? 0 : 1);
    }

    /** 逐模块比对磁盘版本与库内版本。 */
    private static void inspect(Connection conn, Module m) throws SQLException {
        m.fileVersions = scanFileVersions(m.migrationDir);
        m.applied = new TreeMap<>();
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT version, success, type FROM `" + m.database
                     + "`.flyway_schema_history")) {
            m.hasHistoryTable = true;
            while (rs.next()) {
                String version = rs.getString(1);
                boolean success = rs.getBoolean(2);
                Integer major = parseVersion(version);
                // BASELINE 行是「存量库自动打底」的标记，不对应磁盘文件，不能算 orphan；
                // 但它声明了「≤ 该版本视为已应用」，否则 baseline-version=1 的库会把 V1 误判成待应用
                if ("BASELINE".equalsIgnoreCase(rs.getString(3))) {
                    if (major != null) {
                        m.baselineVersion = Math.max(m.baselineVersion, major);
                    }
                    continue;
                }
                if (major == null) {
                    continue;
                }
                m.applied.put(major, success);
            }
        } catch (SQLException e) {
            // 库不存在 / 没迁移过：都按「未接入」报告，不视为漂移
            m.hasHistoryTable = false;
        }
        for (Map.Entry<Integer, Boolean> e : m.applied.entrySet()) {
            if (!e.getValue()) {
                m.failed.add(e.getKey());
            }
            if (!m.fileVersions.containsKey(e.getKey())) {
                m.orphan.add(e.getKey());
            }
        }
        for (Integer v : m.fileVersions.keySet()) {
            if (!m.applied.containsKey(v) && v > m.baselineVersion) {
                m.pending.add(v);
            }
        }
    }

    /** 版本号可能形如 1.1 / 12：只取首段整数参与主序列比对。 */
    private static Integer parseVersion(String version) {
        if (version == null) {
            return null;
        }
        Matcher matcher = Pattern.compile("^(\\d+)").matcher(version.trim());
        return matcher.find() ? Integer.valueOf(matcher.group(1)) : null;
    }

    /** 收集模块：application.yml 里的库名 + 同级/子级的 db/migration 目录。 */
    private static List<Module> discoverModules(Path backend) {
        List<Module> modules = new ArrayList<>();
        Map<String, Path> ymlByModule = new LinkedHashMap<>();
        Map<String, Path> dirByModule = new LinkedHashMap<>();
        try {
            Files.walk(backend).forEach(path -> {
                String normalized = path.toString().replace('\\', '/');
                if (normalized.endsWith("src/main/resources/application.yml")) {
                    Path module = moduleRoot(backend, path);
                    if (module != null) {
                        ymlByModule.putIfAbsent(module.toString(), path);
                    }
                } else if (normalized.endsWith("src/main/resources/db/migration") && Files.isDirectory(path)) {
                    Path module = moduleRoot(backend, path);
                    if (module != null) {
                        dirByModule.putIfAbsent(module.toString(), path);
                    }
                }
            });
        } catch (Exception e) {
            System.err.println("扫描后端目录失败: " + e.getMessage());
            return modules;
        }
        Map<String, Path> sorted = new TreeMap<>(dirByModule);
        for (Map.Entry<String, Path> e : sorted.entrySet()) {
            Path yml = ymlByModule.get(e.getKey());
            if (yml == null) {
                continue;
            }
            String database = readDatabaseName(yml);
            if (database == null) {
                continue;
            }
            Module m = new Module();
            m.path = e.getKey();
            m.database = database;
            m.migrationDir = e.getValue();
            modules.add(m);
        }
        return modules;
    }

    /**
     * 模块根：迁移目录在 starter 子模块里时（auth / file 的打包结构），回溯到含 application.yml 的
     * 那一级，避免把同一服务拆成「有 yml 没迁移」和「有迁移没 yml」两半。
     */
    private static Path moduleRoot(Path backend, Path path) {
        Path cursor = path;
        while (cursor != null && cursor.startsWith(backend) && !cursor.equals(backend)) {
            if (Files.exists(cursor.resolve("pom.xml"))) {
                return cursor;
            }
            cursor = cursor.getParent();
        }
        return null;
    }

    /** 从 application.yml 里取 datasource 的库名。 */
    private static String readDatabaseName(Path yml) {
        try {
            String text = new String(Files.readAllBytes(yml), "UTF-8");
            Matcher m = DATABASE_NAME.matcher(text);
            return m.find() ? m.group() : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** 磁盘上的版本 → 文件名。 */
    private static Map<Integer, String> scanFileVersions(Path dir) {
        Map<Integer, String> versions = new TreeMap<>();
        try (DirectoryStream<Path> stream = Files.newDirectoryStream(dir, "V*.sql")) {
            for (Path file : stream) {
                String name = file.getFileName().toString();
                Matcher m = MIGRATION_FILE.matcher(name);
                if (m.matches()) {
                    versions.put(Integer.valueOf(m.group(1)), name);
                }
            }
        } catch (Exception e) {
            System.err.println("读取迁移目录失败 " + dir + ": " + e.getMessage());
        }
        return versions;
    }

    private static void printHuman(List<Module> modules, List<Module> drifted) {
        int clean = 0;
        int untouched = 0;
        for (Module m : modules) {
            if (!m.hasHistoryTable) {
                untouched++;
                System.out.printf("未接入  %-46s %-20s 迁移文件 %d 个，库里没有 flyway_schema_history%n",
                        m.path, m.database, m.fileVersions.size());
                continue;
            }
            if (!m.hasDrift()) {
                clean++;
                System.out.printf("OK      %-46s %-20s 已应用 %d / 文件 %d%s%n",
                        m.path, m.database, m.applied.size(), m.fileVersions.size(), m.baselineNote());
                continue;
            }
            System.out.printf("FAIL    %-46s %-20s 已应用 %d / 文件 %d%s%n",
                    m.path, m.database, m.applied.size(), m.fileVersions.size(), m.baselineNote());
            printDetail("待应用", m.pending);
            printDetail("库有文件无", m.orphan);
            printDetail("失败残留", m.failed);
        }
        System.out.printf("%nRESULT %s  模块 %d（干净 %d / 未接入 %d / 漂移 %d）%n",
                drifted.isEmpty() ? "PASS" : "FAIL", modules.size(), clean, untouched, drifted.size());
        if (!drifted.isEmpty()) {
            System.out.println("处理建议：待应用 → 重启对应服务或手动 migrate；库有文件无 → 找回被删的迁移文件"
                    + "（否则 validate 会拒绝启动）；失败残留 → 修正脚本后 flyway repair 再 migrate。");
        }
    }

    private static void printDetail(String label, List<Integer> versions) {
        if (versions.isEmpty()) {
            return;
        }
        StringBuilder sb = new StringBuilder("          ").append(label).append(':');
        versions.stream().limit(40).forEach(v -> sb.append(" V").append(v));
        if (versions.size() > 40) {
            sb.append(" …(共 ").append(versions.size()).append(" 个)");
        }
        System.out.println(sb);
    }

    private static void printJson(List<Module> modules, List<Module> drifted) {
        StringBuilder sb = new StringBuilder("{\n  \"modules\": [\n");
        List<String> rows = new ArrayList<>();
        for (Module m : modules) {
            StringBuilder row = new StringBuilder("    {");
            row.append("\"module\":\"").append(m.path.replace('\\', '/')).append("\",");
            row.append("\"database\":\"").append(m.database).append("\",");
            row.append("\"has_history_table\":").append(m.hasHistoryTable).append(',');
            row.append("\"files\":").append(m.fileVersions.size()).append(',');
            row.append("\"applied\":").append(m.applied.size()).append(',');
            row.append("\"baseline_version\":").append(m.baselineVersion).append(',');
            row.append("\"pending\":").append(m.pending).append(',');
            row.append("\"orphan\":").append(m.orphan).append(',');
            row.append("\"failed\":").append(m.failed);
            row.append('}');
            rows.add(row.toString());
        }
        sb.append(String.join(",\n", rows)).append("\n  ],\n");
        sb.append("  \"gate\":\"").append(drifted.isEmpty() ? "PASS" : "FAIL").append("\",\n");
        sb.append("  \"drifted\":").append(drifted.size()).append(",\n");
        sb.append("  \"reason\":\"").append(drifted.isEmpty() ? "" : "pending/orphan/failed migrations detected")
                .append("\"\n}\n");
        System.out.print(sb);
    }

    private static Map<String, String> parseArgs(String[] args) {
        Map<String, String> opts = new LinkedHashMap<>();
        for (String arg : args) {
            if (!arg.startsWith("--")) {
                continue;
            }
            int eq = arg.indexOf('=');
            if (eq < 0) {
                opts.put(arg.substring(2), "true");
            } else {
                opts.put(arg.substring(2, eq), arg.substring(eq + 1));
            }
        }
        return opts;
    }

    /** 一个「模块 ↔ 库」的比对结果。 */
    private static final class Module {
        private String path;
        private String database;
        private Path migrationDir;
        private Map<Integer, String> fileVersions = new TreeMap<>();
        private Map<Integer, Boolean> applied = new TreeMap<>();
        private final List<Integer> pending = new ArrayList<>();
        private final List<Integer> orphan = new ArrayList<>();
        private final List<Integer> failed = new ArrayList<>();
        private boolean hasHistoryTable;
        private int baselineVersion = 0;

        private String baselineNote() {
            return baselineVersion > 0 ? "（baseline=V" + baselineVersion + "）" : "";
        }

        private boolean hasDrift() {
            return !pending.isEmpty() || !orphan.isEmpty() || !failed.isEmpty();
        }
    }
}
