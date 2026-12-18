package com.bluewhale.common.security.abac;

import com.sun.net.httpserver.HttpServer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * {@link AbacRowFilter} 单测：无条件放行、条件合并、DENY、默认拒绝、快照未加载与主体豁免。
 *
 * @author BlueWhale
 */
class AbacRowFilterTest {

    /** 行级策略快照 */
    private static final String SNAPSHOT_BODY = "{\"code\":0,\"message\":\"ok\",\"data\":["
            + "{\"policyCode\":\"crm_read_admin\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"tenant_admin\","
            + "\"effect\":\"ALLOW\",\"priority\":10},"
            + "{\"policyCode\":\"crm_read_sales_own\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_sales\","
            + "\"effect\":\"ALLOW\",\"conditionJson\":\"{\\\"field\\\":\\\"owner_id\\\","
            + "\\\"op\\\":\\\"EQ\\\",\\\"value\\\":\\\"$user.userId\\\"}\",\"priority\":20},"
            + "{\"policyCode\":\"crm_read_manager_dept\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_sales_manager\","
            + "\"effect\":\"ALLOW\",\"conditionJson\":\"{\\\"field\\\":\\\"dept_id\\\","
            + "\\\"op\\\":\\\"IN\\\",\\\"value\\\":[\\\"$user.deptId\\\"]}\",\"priority\":20},"
            + "{\"policyCode\":\"crm_deny_auditor\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_auditor\","
            + "\"effect\":\"DENY\",\"priority\":30},"
            + "{\"policyCode\":\"crm_read_bad_condition\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_bad\","
            + "\"effect\":\"ALLOW\",\"conditionJson\":\"{\\\"field\\\":\\\"owner_id\\\","
            + "\\\"op\\\":\\\"LIKE\\\",\\\"value\\\":\\\"x\\\"}\",\"priority\":20}"
            + "]}";

    private HttpServer server;

    private final JsonMapper objectMapper = JsonMapper.builder().build();

    private SimpleMeterRegistry meterRegistry;

    @BeforeEach
    void setUp() {
        meterRegistry = new SimpleMeterRegistry();
    }

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    private AbacRowFilter filter(AtomicReference<String> bodyRef) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/auth/v1/internal/abac/snapshot", exchange -> {
            byte[] resp = bodyRef.get().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        server.start();
        int port = server.getAddress().getPort();
        AbacProperties properties = new AbacProperties();
        properties.setEnabled(true);
        properties.setServiceName("whale-crm");
        properties.setAuthUrl("http://127.0.0.1:" + port);
        RestClient restClient = RestClient.builder().baseUrl("http://127.0.0.1:" + port).build();
        AbacSnapshotHolder holder = new AbacSnapshotHolder(properties, new MockEnvironment(), null,
                restClient, objectMapper);
        holder.reload();
        return new AbacRowFilter(holder, meterRegistry);
    }

    private static AbacUserContext user(String userId, String deptId, String... roles) {
        return new AbacUserContext(userId, Set.of(roles), deptId, "1");
    }

    @Test
    @DisplayName("无条件 ALLOW：不过滤")
    void shouldNotRestrictForUnconditionalAllow() throws Exception {
        AbacRowFilter filter = filter(new AtomicReference<>(SNAPSHOT_BODY));

        AbacRowFilter.RowDecision decision = filter.decide("data:crm:customer", "READ",
                user("1", "10", "tenant_admin"), "");

        assertThat(decision.restricted()).isFalse();
        assertThat(decision.denied()).isFalse();
        assertThat(decision.reason()).isEqualTo("allow");
        assertThat(decision.policyCode()).isEqualTo("crm_read_admin");
    }

    @Test
    @DisplayName("带条件 ALLOW：生成带列前缀的谓词，多角色条件按 OR 合并")
    void shouldRestrictByConditionalAllow() throws Exception {
        AbacRowFilter filter = filter(new AtomicReference<>(SNAPSHOT_BODY));

        AbacRowFilter.RowDecision own = filter.decide("data:crm:customer", "READ",
                user("7", "10", "crm_sales"), "");
        assertThat(own.restricted()).isTrue();
        assertThat(own.denied()).isFalse();
        assertThat(own.predicate()).isEqualTo("(owner_id = 7)");

        AbacRowFilter.RowDecision dept = filter.decide("data:crm:customer", "READ",
                user("8", "10", "crm_sales_manager"), "t.");
        assertThat(dept.restricted()).isTrue();
        assertThat(dept.predicate()).isEqualTo("(t.dept_id IN (10))");

        AbacRowFilter.RowDecision both = filter.decide("data:crm:customer", "READ",
                user("7", "10", "crm_sales", "crm_sales_manager"), "");
        assertThat(both.restricted()).isTrue();
        assertThat(both.predicate()).isEqualTo("(owner_id = 7) OR (dept_id IN (10))");
    }

    @Test
    @DisplayName("DENY 拒绝；条件不成立或非法视为无可见行；无策略不过滤（由对象级 PEP 默认拒绝）")
    void shouldDenyForDenyPolicyAndMissingScope() throws Exception {
        AbacRowFilter filter = filter(new AtomicReference<>(SNAPSHOT_BODY));

        AbacRowFilter.RowDecision deny = filter.decide("data:crm:customer", "READ",
                user("9", "10", "crm_auditor"), "");
        assertThat(deny.denied()).isTrue();
        assertThat(deny.reason()).isEqualTo("deny");
        assertThat(deny.policyCode()).isEqualTo("crm_deny_auditor");

        AbacRowFilter.RowDecision badCondition = filter.decide("data:crm:customer", "READ",
                user("9", "10", "crm_bad"), "");
        assertThat(badCondition.denied()).isTrue();
        assertThat(badCondition.reason()).isEqualTo("no-scope");

        AbacRowFilter.RowDecision noPolicy = filter.decide("data:crm:customer", "READ",
                user("9", "10", "nobody"), "");
        assertThat(noPolicy.restricted()).isFalse();
        assertThat(noPolicy.denied()).isFalse();
        assertThat(noPolicy.reason()).isEqualTo("no-policy");

        assertThat(meterRegistry.counter("whale.abac.row", "result", "deny").count()).isEqualTo(2.0);
        assertThat(meterRegistry.counter("whale.abac.row", "result", "no-policy").count()).isEqualTo(1.0);
    }

    @Test
    @DisplayName("super_admin / 非 HTTP 上下文不过滤；快照未加载拒绝")
    void shouldHandleExemptionsAndMissingSnapshot() throws Exception {
        AbacRowFilter filter = filter(new AtomicReference<>(SNAPSHOT_BODY));

        assertThat(filter.decide("data:crm:customer", "READ", user("1", null, "super_admin"), "")
                .restricted()).isFalse();
        assertThat(filter.decide("data:crm:customer", "READ", null, "").restricted()).isFalse();
        assertThat(filter.decide("data:crm:customer", "READ", user("1", null, "super_admin"), "")
                .reason()).isEqualTo("super-admin");
        assertThat(filter.decide("data:crm:customer", "READ", null, "").reason()).isEqualTo("no-context");
    }

    @Test
    @DisplayName("快照未加载：行过滤拒绝全部行（fail-closed）")
    void shouldDenyWhenSnapshotNotLoaded() throws Exception {
        AbacRowFilter notLoaded = filter(new AtomicReference<>("not-json"));

        AbacRowFilter.RowDecision decision = notLoaded.decide("data:crm:customer", "READ",
                user("1", "10", "tenant_admin"), "");

        assertThat(decision.denied()).isTrue();
        assertThat(decision.reason()).isEqualTo("no-snapshot");
    }
}
