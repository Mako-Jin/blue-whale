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
 * {@link AbacDecider} 单测：super_admin 放行、未加载快照拒绝、DENY 优先、ALLOW 放行、默认拒绝与指标。
 *
 * @author BlueWhale
 */
class AbacDeciderTest {

    /** 含 DENY + ALLOW 的策略快照 */
    private static final String SNAPSHOT_BODY = "{\"code\":0,\"message\":\"ok\",\"data\":["
            + "{\"policyCode\":\"crm_customer_read_tenant_admin\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"tenant_admin\","
            + "\"effect\":\"ALLOW\",\"priority\":10},"
            + "{\"policyCode\":\"crm_customer_update_crm_admin\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"UPDATE\",\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_admin\","
            + "\"effect\":\"ALLOW\",\"priority\":10},"
            + "{\"policyCode\":\"crm_customer_deny_sales_read\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_sales\","
            + "\"effect\":\"DENY\",\"priority\":20},"
            + "{\"policyCode\":\"crm_customer_taxno_allow_tenant_admin\","
            + "\"resourcePattern\":\"data:crm:customer:taxNo\",\"action\":\"READ\","
            + "\"subjectType\":\"ROLE\",\"subjectValue\":\"tenant_admin\",\"effect\":\"ALLOW\",\"priority\":10},"
            + "{\"policyCode\":\"crm_customer_taxno_deny_crm_sales\","
            + "\"resourcePattern\":\"data:crm:customer:taxNo\",\"action\":\"READ\","
            + "\"subjectType\":\"ROLE\",\"subjectValue\":\"crm_sales\",\"effect\":\"DENY\",\"priority\":20}"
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

    private AbacSnapshotHolder holder(AtomicReference<String> bodyRef) throws Exception {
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
        return new AbacSnapshotHolder(properties, new MockEnvironment(), null, restClient, objectMapper);
    }

    private static AbacUserContext user(String userId, String... roles) {
        return new AbacUserContext(userId, Set.of(roles), null, "1");
    }

    @Test
    @DisplayName("super_admin 直接放行，不依赖快照")
    void shouldAllowSuperAdminWithoutSnapshot() throws Exception {
        AbacSnapshotHolder holder = holder(new AtomicReference<>("not-json"));
        AbacDecider decider = new AbacDecider(holder, meterRegistry);

        AbacDecider.Decision decision = decider.decide("data:crm:customer", "DELETE",
                user("u1", "super_admin"));

        assertThat(decision.allowed()).isTrue();
        assertThat(decision.reason()).isEqualTo("super-admin");
        assertThat(meterRegistry.counter("whale.abac.decision", "result", "super-admin").count())
                .isEqualTo(1.0);
    }

    @Test
    @DisplayName("快照未加载：fail-closed 拒绝（no-snapshot）")
    void shouldDenyWhenSnapshotNotLoaded() throws Exception {
        AbacSnapshotHolder holder = holder(new AtomicReference<>("not-json"));
        AbacDecider decider = new AbacDecider(holder, meterRegistry);

        AbacDecider.Decision decision = decider.decide("data:crm:customer", "READ",
                user("u1", "tenant_admin"));

        assertThat(decision.allowed()).isFalse();
        assertThat(decision.reason()).isEqualTo("no-snapshot");
        assertThat(meterRegistry.counter("whale.abac.decision", "result", "no-snapshot").count())
                .isEqualTo(1.0);
    }

    @Test
    @DisplayName("命中 ALLOW 放行，未命中默认拒绝，DENY 优先于 ALLOW")
    void shouldApplyAllowDenyAndDefaultDeny() throws Exception {
        AbacSnapshotHolder holder = holder(new AtomicReference<>(SNAPSHOT_BODY));
        assertThat(holder.reload()).isTrue();
        AbacDecider decider = new AbacDecider(holder, meterRegistry);

        AbacDecider.Decision allow = decider.decide("data:crm:customer", "READ",
                user("u1", "tenant_admin"));
        assertThat(allow.allowed()).isTrue();
        assertThat(allow.reason()).isEqualTo("allow");
        assertThat(allow.policyCode()).isEqualTo("crm_customer_read_tenant_admin");

        AbacDecider.Decision deny = decider.decide("data:crm:customer", "READ",
                user("u2", "crm_sales"));
        assertThat(deny.allowed()).isFalse();
        assertThat(deny.reason()).isEqualTo("deny");
        assertThat(deny.policyCode()).isEqualTo("crm_customer_deny_sales_read");

        AbacDecider.Decision defaultDeny = decider.decide("data:crm:customer", "UPDATE",
                user("u3", "crm_sales"));
        assertThat(defaultDeny.allowed()).isFalse();
        assertThat(defaultDeny.reason()).isEqualTo("default-deny");

        assertThat(meterRegistry.counter("whale.abac.decision", "result", "allow").count())
                .isEqualTo(1.0);
        assertThat(meterRegistry.counter("whale.abac.decision", "result", "deny").count())
                .isEqualTo(1.0);
        assertThat(meterRegistry.counter("whale.abac.decision", "result", "default-deny").count())
                .isEqualTo(1.0);
    }

    @Test
    @DisplayName("无 MeterRegistry 时判定照常工作（指标空操作）")
    void shouldWorkWithoutMeterRegistry() throws Exception {
        AbacSnapshotHolder holder = holder(new AtomicReference<>(SNAPSHOT_BODY));
        assertThat(holder.reload()).isTrue();
        AbacDecider decider = new AbacDecider(holder, null);

        AbacDecider.Decision decision = decider.decide("data:crm:customer", "UPDATE",
                user("u1", "crm_admin"));

        assertThat(decision.allowed()).isTrue();
        assertThat(decision.reason()).isEqualTo("allow");
    }

    @Test
    @DisplayName("字段级：命中 ALLOW 原样，命中 DENY 脱敏，无策略时敏感字段默认脱敏、非敏感原样")
    void shouldDecideFieldByPolicy() throws Exception {
        AbacSnapshotHolder holder = holder(new AtomicReference<>(SNAPSHOT_BODY));
        assertThat(holder.reload()).isTrue();
        AbacDecider decider = new AbacDecider(holder, meterRegistry);
        String taxNo = "data:crm:customer:taxNo";

        AbacDecider.FieldDecision allow = decider.decideField(taxNo, true, user("u1", "tenant_admin"));
        assertThat(allow.masked()).isFalse();
        assertThat(allow.reason()).isEqualTo("allow");
        assertThat(allow.policyCode()).isEqualTo("crm_customer_taxno_allow_tenant_admin");

        AbacDecider.FieldDecision deny = decider.decideField(taxNo, true, user("u2", "crm_sales"));
        assertThat(deny.masked()).isTrue();
        assertThat(deny.reason()).isEqualTo("deny");
        assertThat(deny.policyCode()).isEqualTo("crm_customer_taxno_deny_crm_sales");

        AbacDecider.FieldDecision defaultMask = decider.decideField(taxNo, true, user("u3", "crm_analyst"));
        assertThat(defaultMask.masked()).isTrue();
        assertThat(defaultMask.reason()).isEqualTo("default-mask");

        AbacDecider.FieldDecision defaultKeep = decider.decideField(taxNo, false, user("u3", "crm_analyst"));
        assertThat(defaultKeep.masked()).isFalse();
        assertThat(defaultKeep.reason()).isEqualTo("default-keep");

        assertThat(meterRegistry.counter("whale.abac.field", "result", "allow").count()).isEqualTo(1.0);
        assertThat(meterRegistry.counter("whale.abac.field", "result", "deny").count()).isEqualTo(1.0);
        assertThat(meterRegistry.counter("whale.abac.field", "result", "default-mask").count()).isEqualTo(1.0);
        assertThat(meterRegistry.counter("whale.abac.field", "result", "default-keep").count()).isEqualTo(1.0);
    }

    @Test
    @DisplayName("字段级：super_admin 原样，非 HTTP 上下文原样，快照未加载时敏感字段脱敏")
    void shouldDecideFieldWithoutSnapshotAndForSuperAdmin() throws Exception {
        AbacSnapshotHolder notLoaded = holder(new AtomicReference<>("not-json"));
        AbacDecider decider = new AbacDecider(notLoaded, meterRegistry);
        String taxNo = "data:crm:customer:taxNo";

        AbacDecider.FieldDecision superAdmin = decider.decideField(taxNo, true, user("u1", "super_admin"));
        assertThat(superAdmin.masked()).isFalse();
        assertThat(superAdmin.reason()).isEqualTo("super-admin");

        AbacDecider.FieldDecision noContext = decider.decideField(taxNo, true, null);
        assertThat(noContext.masked()).isFalse();
        assertThat(noContext.reason()).isEqualTo("no-context");

        AbacDecider.FieldDecision noSnapshotSensitive = decider.decideField(taxNo, true, user("u2", "tenant_admin"));
        assertThat(noSnapshotSensitive.masked()).isTrue();
        assertThat(noSnapshotSensitive.reason()).isEqualTo("no-snapshot");

        AbacDecider.FieldDecision noSnapshotPlain = decider.decideField(taxNo, false, user("u2", "tenant_admin"));
        assertThat(noSnapshotPlain.masked()).isFalse();
        assertThat(noSnapshotPlain.reason()).isEqualTo("no-snapshot");

        assertThat(meterRegistry.counter("whale.abac.field", "result", "no-snapshot").count()).isEqualTo(2.0);
        assertThat(meterRegistry.counter("whale.abac.field", "result", "super-admin").count()).isEqualTo(1.0);
        assertThat(meterRegistry.counter("whale.abac.field", "result", "no-context").count()).isEqualTo(1.0);
    }
}
