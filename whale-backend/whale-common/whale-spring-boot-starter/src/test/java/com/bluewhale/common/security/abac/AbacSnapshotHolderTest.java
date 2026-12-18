package com.bluewhale.common.security.abac;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * {@link AbacSnapshotHolder} 单测：快照拉取解析、失败保留旧快照、未加载态与缺服务名。
 *
 * @author BlueWhale
 */
class AbacSnapshotHolderTest {

    /** 正常快照响应：两条有效策略 + 一条字段缺失（应跳过） */
    private static final String SNAPSHOT_BODY = "{\"code\":0,\"message\":\"ok\",\"data\":["
            + "{\"policyCode\":\"crm_customer_read_tenant_admin\",\"resourcePattern\":\"data:crm:customer\","
            + "\"action\":\"READ\",\"subjectType\":\"ROLE\",\"subjectValue\":\"tenant_admin\","
            + "\"effect\":\"ALLOW\",\"priority\":10,\"conditionJson\":null},"
            + "{\"policyCode\":\"crm_customer_export_deny\",\"resourcePattern\":\"data:crm:*\","
            + "\"action\":\"EXPORT\",\"subjectType\":\"ALL\",\"subjectValue\":\"*\","
            + "\"effect\":\"DENY\",\"priority\":20,\"conditionJson\":null},"
            + "{\"policyCode\":\"broken\",\"resourcePattern\":\"data:crm:customer\",\"action\":\"\","
            + "\"subjectType\":\"ROLE\",\"subjectValue\":\"x\",\"effect\":\"ALLOW\"}"
            + "]}";

    private HttpServer server;

    private final JsonMapper objectMapper = JsonMapper.builder().build();

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    private AbacProperties properties(int port) {
        AbacProperties properties = new AbacProperties();
        properties.setEnabled(true);
        properties.setServiceName("whale-crm");
        properties.setAuthUrl("http://127.0.0.1:" + port);
        properties.setTimeoutMillis(1000);
        return properties;
    }

    private AbacSnapshotHolder holder(AbacProperties properties, AtomicReference<String> bodyRef) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/auth/v1/internal/abac/snapshot", exchange -> {
            String body = bodyRef.get();
            byte[] resp = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        server.start();
        int actualPort = server.getAddress().getPort();
        properties.setAuthUrl("http://127.0.0.1:" + actualPort);
        RestClient restClient = RestClient.builder().baseUrl("http://127.0.0.1:" + actualPort).build();
        return new AbacSnapshotHolder(properties, new MockEnvironment().withProperty(
                "spring.application.name", "whale-crm"), null, restClient, objectMapper);
    }

    @Test
    @DisplayName("拉取成功：解析策略并跳过字段缺失条目")
    void shouldLoadAndSkipBrokenEntries() throws Exception {
        AtomicReference<String> bodyRef = new AtomicReference<>(SNAPSHOT_BODY);
        AbacSnapshotHolder holder = holder(properties(0), bodyRef);

        assertThat(holder.reload()).isTrue();
        assertThat(holder.isLoaded()).isTrue();
        assertThat(holder.size()).isEqualTo(2);
        assertThat(holder.rules()).extracting(AbacPolicyRule::policyCode)
                .containsExactly("crm_customer_read_tenant_admin", "crm_customer_export_deny");
        assertThat(holder.rules().get(0).conditionJson()).isNull();
        assertThat(holder.rules().get(1).isDeny()).isTrue();
    }

    @Test
    @DisplayName("拉取失败：不标记已加载；已加载后失败保留旧快照")
    void shouldKeepOldSnapshotWhenReloadFails() throws Exception {
        AtomicReference<String> bodyRef = new AtomicReference<>(SNAPSHOT_BODY);
        AbacSnapshotHolder holder = holder(properties(0), bodyRef);

        assertThat(holder.reload()).isTrue();
        bodyRef.set("{\"code\":500,\"message\":\"error\",\"data\":null}");
        assertThat(holder.reload()).isFalse();
        assertThat(holder.isLoaded()).isTrue();
        assertThat(holder.size()).isEqualTo(2);
        assertThat(holder.rules()).isNotEmpty();
    }

    @Test
    @DisplayName("首次拉取失败或非 JSON：loaded=false，供判定器 fail-closed")
    void shouldStayNotLoadedWhenFirstReloadFails() throws Exception {
        AtomicReference<String> bodyRef = new AtomicReference<>("not-json");
        AbacSnapshotHolder holder = holder(properties(0), bodyRef);

        assertThat(holder.reload()).isFalse();
        assertThat(holder.isLoaded()).isFalse();
        assertThat(holder.size()).isZero();
    }

    @Test
    @DisplayName("关闭开关或缺服务名：不拉取并返回 false")
    void shouldSkipWhenDisabledOrServiceNameMissing() {
        AbacProperties disabled = properties(0);
        disabled.setEnabled(false);
        RestClient restClient = RestClient.builder().baseUrl("http://127.0.0.1:1").build();
        AbacSnapshotHolder disabledHolder = new AbacSnapshotHolder(disabled,
                new MockEnvironment().withProperty("spring.application.name", "whale-crm"),
                null, restClient, objectMapper);
        assertThat(disabledHolder.reload()).isFalse();
        assertThat(disabledHolder.isLoaded()).isFalse();

        AbacProperties noService = properties(0);
        noService.setServiceName("");
        AbacSnapshotHolder noServiceHolder = new AbacSnapshotHolder(noService, new MockEnvironment(),
                null, restClient, objectMapper);
        assertThat(noServiceHolder.reload()).isFalse();
        assertThat(noServiceHolder.isLoaded()).isFalse();
    }
}
