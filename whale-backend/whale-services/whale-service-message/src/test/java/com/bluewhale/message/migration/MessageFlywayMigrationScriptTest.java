package com.bluewhale.message.migration;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Flyway 迁移脚本基线校验（REQ-SEC-022，message 库）。
 *
 * <p>校验项：版本命名/唯一递增、无 {@code DROP}/{@code TRUNCATE}/{@code DELETE}、
 * {@code V1} 建表集合与 {@code init.sql} 一致。
 *
 * @author BlueWhale
 */
class MessageFlywayMigrationScriptTest {

    /** 迁移脚本目录（相对模块根目录） */
    private static final Path MIGRATION_DIR = Path.of("src/main/resources/db/migration");

    /** 手工初始化脚本（与 V1 基线同源） */
    private static final Path INIT_SCRIPT = Path.of("src/main/resources/db/init.sql");

    /** Flyway 版本化脚本命名 */
    private static final Pattern VERSIONED_NAME = Pattern.compile("V(\\d+)__[A-Za-z0-9_]+.sql");

    /** 建表语句（兼容 init.sql 与 V1 的两种写法） */
    private static final Pattern CREATE_TABLE =
            Pattern.compile("^CREATE TABLE(?: IF NOT EXISTS)? (\\w+) \\(", Pattern.MULTILINE);

    /**
     * 版本命名、唯一递增与破坏性语句校验
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("迁移脚本命名合规且无破坏性语句")
    void scriptsShouldBeVersionedAndNonDestructive() throws IOException {
        List<Path> scripts = migrationScripts();
        assertFalse(scripts.isEmpty(), "db/migration 目录下应至少存在一个迁移脚本");
        // 版本号按数值排序后校验：文件名排序是字典序，V10 会排到 V1 前面（"V10__" < "V1__"），
        // 直接按文件顺序断言递增会误报，也会掩盖真正的编号错乱
        List<Long> versions = scripts.stream()
                .map(MessageFlywayMigrationScriptTest::versionOf)
                .sorted()
                .collect(Collectors.toList());
        assertEquals(versions.size(), Set.copyOf(versions).size(), "版本号不可重复：" + versions);
        for (int i = 1; i < versions.size(); i++) {
            assertTrue(versions.get(i) > versions.get(i - 1), "脚本版本号必须严格递增：" + versions);
        }
        for (Path script : scripts) {
            for (String line : Files.readAllLines(script, StandardCharsets.UTF_8)) {
                String statement = line.trim().toUpperCase();
                if (statement.startsWith("--") || statement.isEmpty()) {
                    continue;
                }
                assertFalse(statement.startsWith("DROP "), script.getFileName() + " 含 DROP 语句：" + line);
                assertFalse(statement.startsWith("TRUNCATE "), script.getFileName() + " 含 TRUNCATE 语句：" + line);
                assertFalse(statement.startsWith("DELETE "), script.getFileName() + " 含 DELETE 语句：" + line);
            }
        }
    }

    /**
     * 基线一致性：全部迁移脚本建表集合与 init.sql 一致
     *
     * <p>V1 之后的增量脚本（如 V2 回执表）同样要回写 {@code init.sql}——手工空库初始化
     * 与 Flyway 增量部署必须收敛到同一份表结构，否则两条部署路径会分叉。</p>
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("迁移脚本建表集合与 init.sql 一致")
    void baselineShouldMatchInitScript() throws IOException {
        Set<String> initTables = extractTables(INIT_SCRIPT);
        Set<String> migratedTables = new LinkedHashSet<>();
        for (Path script : migrationScripts()) {
            migratedTables.addAll(extractTables(script));
        }
        assertFalse(initTables.isEmpty(), "init.sql 未解析到建表语句");
        assertEquals(initTables, migratedTables, "迁移脚本与 init.sql 的建表集合不一致");
        assertEquals(9, migratedTables.size(), "消息服务 迁移脚本应包含 9 张表");
        for (String table : List.of("msg_template", "msg_record", "msg_delivery",
                "msg_announcement", "msg_receipt", "msg_callback_task", "msg_archive_watermark")) {
            assertTrue(migratedTables.contains(table), "迁移脚本必须包含表：" + table);
        }

    }

    /**
     * V9 概览索引与 init.sql 同步（T5.8）
     *
     * <p>三件事一起钉：V9 真的建了四个索引、init.sql 的建表语句里也有、被最左前缀覆盖的
     * {@code idx_tenant_status} 已经从 init.sql 删掉。只断言"迁移里有"是不够的——
     * 空库走 init.sql、存量库走 Flyway，两条路必须收敛到同一份索引集合。</p>
     *
     * <p><b>断言前先剥掉行注释</b>：表内说明文字会提到被删的索引名，
     * 不剥就成了"文档写了 = DDL 建了"。</p>
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("V9 概览索引与 init.sql 同步")
    void overviewIndexesShouldBeSyncedWithInitScript() throws IOException {
        String migration = Files.readString(MIGRATION_DIR.resolve("V9__message_overview_index.sql"),
                StandardCharsets.UTF_8);
        String initSql = Files.readString(INIT_SCRIPT, StandardCharsets.UTF_8);
        for (String index : List.of("idx_tenant_sent", "idx_tenant_status_sent",
                "idx_tenant_status_create", "idx_status_create")) {
            assertTrue(migration.contains(index), "V9 应创建索引：" + index);
            assertTrue(initSql.contains(index), "init.sql 应同步索引：" + index);
        }
        String deliveryBlock = stripLineComments(initSql.substring(
                initSql.indexOf("CREATE TABLE IF NOT EXISTS msg_delivery"),
                initSql.indexOf("COMMENT='消息投递记录表'")));
        assertFalse(deliveryBlock.contains("idx_tenant_status "),
                "msg_delivery 的 idx_tenant_status 已被 idx_tenant_status_sent 最左前缀覆盖，"
                        + "init.sql 不应再单建");
        String recordBlock = stripLineComments(initSql.substring(
                initSql.indexOf("CREATE TABLE IF NOT EXISTS msg_record"),
                initSql.indexOf("COMMENT='逻辑消息记录表'")));
        assertTrue(recordBlock.contains("idx_tenant_status_create"),
                "msg_record 应保留带租户的积压索引（概览用）");
        assertTrue(recordBlock.contains("idx_status_create"),
                "msg_record 应保留跨租户的积压索引（补偿任务无租户上下文，带租户前缀的用不上）");
    }

    /**
     * 去掉 SQL 行注释，避免"注释里提到索引名"被当成"建了索引"
     *
     * @param sql SQL 片段
     * @return 去掉 {@code --} 行注释后的片段
     */
    private static String stripLineComments(String sql) {
        return sql.lines()
                .filter(line -> !line.trim().startsWith("--"))
                .collect(Collectors.joining("\n"));
    }

    /**
     * OA M0 通知模板种子包含 5 个模板编码，且脚本无破坏性语句
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("OA M0 通知模板种子齐全")
    void oaM0NotifySeedShouldContainFiveTemplates() throws IOException {
        Path seed = Path.of("src/main/resources/db/migration-5.86-oa-m0-notify.sql");
        String script = Files.readString(seed, StandardCharsets.UTF_8);
        for (String code : List.of("OA_APPROVAL_TODO", "OA_APPROVAL_RESULT", "OA_APPROVAL_CC",
                "OA_APPROVAL_URGE", "OA_LEAVE_BALANCE")) {
            assertTrue(script.contains(code), "5.86 种子缺少模板：" + code);
        }
        for (String line : Files.readAllLines(seed, StandardCharsets.UTF_8)) {
            String statement = line.trim().toUpperCase();
            if (statement.startsWith("--") || statement.isEmpty()) {
                continue;
            }
            assertFalse(statement.startsWith("DROP "), "5.86 种子含 DROP 语句：" + line);
            assertFalse(statement.startsWith("TRUNCATE "), "5.86 种子含 TRUNCATE 语句：" + line);
            assertFalse(statement.startsWith("DELETE "), "5.86 种子含 DELETE 语句：" + line);
        }
    }

    /**
     * OA M1B-2b 出差报告提醒模板种子包含模板编码与幂等保护
     *
     * @throws IOException 读取脚本失败
     */
    @Test
    @DisplayName("OA M1B-2b 出差报告提醒模板种子齐全")
    void oaM1bTripReminderSeedShouldContainTemplate() throws IOException {
        Path seed = Path.of("src/main/resources/db/migration-5.86-oa-m1b-trip-reminder.sql");
        String script = Files.readString(seed, StandardCharsets.UTF_8);
        assertTrue(script.contains("OA_TRIP_REPORT_REMINDER"), "5.86 种子缺少模板：OA_TRIP_REPORT_REMINDER");
        assertTrue(script.contains("WHERE NOT EXISTS"), "模板种子必须使用 WHERE NOT EXISTS 保证幂等");
        for (String placeholder : List.of("${applicant}", "${destination}", "${endDate}",
                "${businessUrl}")) {
            assertTrue(script.contains(placeholder), "出差报告提醒模板缺少占位符：" + placeholder);
        }
        for (String line : Files.readAllLines(seed, StandardCharsets.UTF_8)) {
            String statement = line.trim().toUpperCase();
            if (statement.startsWith("--") || statement.isEmpty()) {
                continue;
            }
            assertFalse(statement.startsWith("DROP "), "5.86 种子含 DROP 语句：" + line);
            assertFalse(statement.startsWith("TRUNCATE "), "5.86 种子含 TRUNCATE 语句：" + line);
            assertFalse(statement.startsWith("DELETE "), "5.86 种子含 DELETE 语句：" + line);
        }
    }

    /**
     * 列出迁移脚本并按文件名字典序返回
     *
     * @return 迁移脚本路径
     * @throws IOException 读取目录失败
     */
    private static List<Path> migrationScripts() throws IOException {
        try (var stream = Files.list(MIGRATION_DIR)) {
            return stream.filter(path -> path.getFileName().toString().endsWith(".sql"))
                    .sorted()
                    .collect(Collectors.toList());
        }
    }

    /**
     * 解析脚本版本号
     *
     * @param script 脚本路径
     * @return 版本号
     */
    private static Long versionOf(Path script) {
        Matcher matcher = VERSIONED_NAME.matcher(script.getFileName().toString());
        assertTrue(matcher.matches(), "脚本命名不符合 V<版本>__<描述>.sql：" + script.getFileName());
        return Long.valueOf(matcher.group(1));
    }

    /**
     * 解析脚本中的建表名集合
     *
     * @param path 脚本路径
     * @return 表名集合（保持出现顺序）
     * @throws IOException 读取失败
     */
    private static Set<String> extractTables(Path path) throws IOException {
        Set<String> tables = new LinkedHashSet<>();
        Matcher matcher = CREATE_TABLE.matcher(Files.readString(path, StandardCharsets.UTF_8));
        while (matcher.find()) {
            tables.add(matcher.group(1));
        }
        return tables;
    }
}