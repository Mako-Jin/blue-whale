package com.bluewhale.pay.integration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.mysql.MySQLContainer;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * 归档观测查询的索引生效验证（V9）。
 *
 * <p>V9 给四张表补了单列 {@code create_time} 索引，理由是归档/监控谓词不带
 * {@code tenant_id}，用不上 V8 的 {@code (tenant_id, create_time)}——最左列没被约束。
 * 这条推断此前只有注释没有证据，本用例用真实 MySQL 的 {@code EXPLAIN} 把它钉死：</p>
 *
 * <ul>
 *   <li>{@code possible_keys} 必须包含 {@code idx_create_time}（索引对谓词可用）</li>
 *   <li>实际执行计划必须是 {@code range} 且命中 {@code idx_create_time}</li>
 * </ul>
 *
 * <p>关于 {@code idx_tenant_create_time}：它在跨租户谓词下仍会出现在 {@code possible_keys} 里，
 * 但只能退化成 {@code type=index} 的全索引扫描（最左列 {@code tenant_id} 未被约束），
 * 所以判断依据是访问类型而非候选列表——这正是 V9 要消掉的代价。</p>
 *
 * <p>造数口径：每表 1000 行、按天递增，查询条件卡在 2% 位置。
 * 空表上 EXPLAIN 的计划不稳定（优化器倾向全表扫），必须造量才能验证真实选择。
 * 造数后执行 {@code ANALYZE TABLE}，避免统计信息滞后导致计划漂移。</p>
 *
 * @author BlueWhale
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE, properties = {
        "spring.cloud.nacos.discovery.enabled=false",
        "spring.cloud.nacos.discovery.register-enabled=false",
        "spring.cloud.nacos.config.enabled=false",
        "spring.cloud.nacos.config.import-check.enabled=false",
        "spring.cloud.service-registry.auto-registration.enabled=false",
        "whale.i18n.enabled=false",
        "logging.level.com.bluewhale=warn"
})
@Testcontainers(disabledWithoutDocker = true)
class PayArchiveIndexPlanTest {

    /** 每表造多少行：太小优化器会直接全表扫，测不出索引选择 */
    private static final int ROWS = 1000;

    /** 造数起点，按天递增 */
    private static final LocalDateTime BASE = LocalDateTime.of(2025, 1, 1, 0, 0);

    /** 归档谓词上界：只命中前 2%，让 range 明显优于全表扫 */
    private static final LocalDateTime BEFORE = BASE.plusDays(20);

    @Container
    static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.4")
            .withDatabaseName("bluewhale_pay")
            .withUsername("whale_test")
            .withPassword("whale_test");

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", MYSQL::getJdbcUrl);
        registry.add("spring.datasource.username", MYSQL::getUsername);
        registry.add("spring.datasource.password", MYSQL::getPassword);
        registry.add("spring.flyway.enabled", () -> "true");
    }

    /** 样本是否已造好（跨用例生效，避免重复造数） */
    private static boolean seeded;

    @Autowired
    private JdbcTemplate jdbc;

    /**
     * 只在首个用例前造一次数（三个用例都只读，重复造数白等 100 秒）。
     *
     * <p>不用 {@code @BeforeAll}：若改用 {@code PER_CLASS} 生命周期让 {@code @BeforeAll}
     * 可非静态，JUnit 会先创建测试实例、再跑 {@code @BeforeAll}，而 Spring 在创建实例时
     * 就开始加载上下文，此时 Testcontainers 尚未启动容器，
     * {@code @DynamicPropertySource} 会抛「Mapped port can only be obtained after the
     * container is started」。故保持方法级生命周期 + 静态标记。</p>
     */
    @BeforeEach
    void seed() {
        if (seeded) {
            return;
        }
        seeded = true;
        seedTransactions("pay_transaction");
        seedTransactions("pay_transaction_history");
        seedNotifyTasks("pay_notify_task");
        seedNotifyTasks("pay_notify_task_history");
        for (String table : List.of("pay_transaction", "pay_transaction_history",
                "pay_notify_task", "pay_notify_task_history")) {
            jdbc.execute("ANALYZE TABLE " + table);
        }
    }

    @Test
    @DisplayName("积压查询：pay_transaction 按 create_time 走 range，且用不上带租户前缀的索引")
    void transactionBacklogShouldUseCreateTimeIndex() {
        assertCreateTimeRange("pay_transaction", "SELECT COUNT(*) FROM pay_transaction WHERE create_time < ?");
    }

    @Test
    @DisplayName("积压查询：pay_notify_task 的 SUCCESS + create_time 谓词走 create_time 索引")
    void notifyBacklogShouldUseCreateTimeIndex() {
        assertCreateTimeRange("pay_notify_task",
                "SELECT COUNT(*) FROM pay_notify_task WHERE status = 'SUCCESS' AND create_time < ?");
    }

    @Test
    @DisplayName("超期查询：两张归档表按 create_time 走 range，不退回全表扫")
    void historyOverdueShouldUseCreateTimeIndex() {
        assertCreateTimeRange("pay_transaction_history",
                "SELECT COUNT(*) FROM pay_transaction_history WHERE create_time < ?");
        assertCreateTimeRange("pay_notify_task_history",
                "SELECT COUNT(*) FROM pay_notify_task_history WHERE create_time < ?");
    }

    /**
     * 断言某条归档观测查询命中单列 {@code create_time} 索引。
     *
     * @param table 目标表（仅用于断言消息）
     * @param sql   与 {@code PayArchiveMapper} 逐字一致的观测查询
     */
    private void assertCreateTimeRange(String table, String sql) {
        Map<String, Object> plan = jdbc.queryForMap("EXPLAIN " + sql, Timestamp.valueOf(BEFORE));
        String type = String.valueOf(plan.get("type"));
        String chosen = String.valueOf(plan.get("key"));
        String possible = String.valueOf(plan.get("possible_keys"));

        // 索引必须对谓词可用：被删掉时 possible_keys 里不会再有它，key 会退成 NULL 或全表扫
        assertTrue(possible.contains("idx_create_time"),
                table + " 的 create_time 谓词应可用 idx_create_time，实际 possible_keys=" + possible);
        // 真正的证伪点是访问类型：V8 的 (tenant_id, create_time) 在跨租户谓词下最左列未被约束，
        // 只能退化成 type=index 的全索引扫描（possible_keys 里仍会出现，那不代表能用)。
        // 命中单列 idx_create_time 才会是 type=range。
        assertEquals("range", type,
                table + " 应走 range 访问（退化时是全索引扫描 type=index），实际 type=" + type
                        + "，possible_keys=" + possible + "，key=" + chosen);
        assertEquals("idx_create_time", chosen,
                table + " 应命中 idx_create_time，实际 key=" + chosen + "，计划=" + plan);
    }

    /**
     * 造支付流水样本行。
     *
     * @param table 目标表名（主表与归档表结构一致）
     */
    private void seedTransactions(String table) {
        List<Object[]> rows = new ArrayList<>(ROWS);
        for (int i = 0; i < ROWS; i++) {
            Timestamp created = Timestamp.valueOf(BASE.plusDays(i));
            rows.add(new Object[]{i + 1L, 1L, i + 1L, "IT-" + i, "PAY", "MOCK",
                    new java.math.BigDecimal("100.00"), "CNY", null, "SUCCESS", null, created, created});
        }
        jdbc.batchUpdate("INSERT INTO " + table + " (id, tenant_id, order_id, order_no, type, channel, "
                + "amount, currency, provider_trade_no, status, error_message, create_time, update_time) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", rows);
    }

    /**
     * 造通知任务样本行（一半 SUCCESS，模拟归档只搬成功任务的口径）。
     *
     * @param table 目标表名（主表与归档表结构一致，归档表只存 SUCCESS）
     */
    private void seedNotifyTasks(String table) {
        List<Object[]> rows = new ArrayList<>(ROWS);
        for (int i = 0; i < ROWS; i++) {
            Timestamp created = Timestamp.valueOf(BASE.plusDays(i));
            rows.add(new Object[]{i + 1L, 1L, "MALL_ORDER", "MO-" + i, "PAID",
                    "whale-mall/internal/paid", "{}", i % 2 == 0 ? "SUCCESS" : "PENDING",
                    0, created, created, created});
        }
        jdbc.batchUpdate("INSERT INTO " + table + " (id, tenant_id, biz_type, biz_order_no, event, "
                + "notify_url, payload, status, retry_count, next_retry_at, create_time, update_time) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", rows);
    }
}
