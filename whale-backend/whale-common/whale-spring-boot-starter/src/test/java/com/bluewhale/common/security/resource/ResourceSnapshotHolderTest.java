package com.bluewhale.common.security.resource;

import com.bluewhale.common.security.ResourceDrivenProperties;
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
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * {@link ResourceSnapshotHolder} 单测：快照拉取解析、PathPattern 匹配、失败保留旧快照。
 *
 * @author BlueWhale
 */
class ResourceSnapshotHolderTest {

    /** 正常快照响应：一条 PERMISSION 资源 + 一条带路径参数资源 + 一条非 API 资源 */
    private static final String SNAPSHOT_BODY = "{\"code\":0,\"message\":\"ok\",\"data\":["
            + "{\"resourceKey\":\"whale-test:GET:/t/v1/ping\",\"resourceType\":\"API\",\"httpMethod\":\"GET\","
            + "\"pathPattern\":\"/t/v1/ping\",\"accessMode\":\"PERMISSION\",\"visibility\":\"INTERNAL\","
            + "\"permCodes\":[\"sys:t:list\"]},"
            + "{\"resourceKey\":\"whale-test:GET:/t/v1/items/{id}\",\"resourceType\":\"API\",\"httpMethod\":\"GET\","
            + "\"pathPattern\":\"/t/v1/items/{id}\",\"accessMode\":\"AUTHENTICATED\",\"visibility\":\"EXTERNAL\","
            + "\"permCodes\":[]},"
            + "{\"resourceKey\":\"data:test:item\",\"resourceType\":\"DATA_OBJECT\",\"httpMethod\":null,"
            + "\"pathPattern\":null,\"accessMode\":\"PERMISSION\",\"visibility\":\"INTERNAL\",\"permCodes\":[]}"
            + "]}";

    private HttpServer server;

    private final JsonMapper objectMapper = JsonMapper.builder().build();

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    private ResourceDrivenProperties properties(int port) {
        ResourceDrivenProperties properties = new ResourceDrivenProperties();
        properties.setEnabled(true);
        properties.setServiceName("whale-test");
        properties.setAuthUrl("http://127.0.0.1:" + port);
        properties.setTimeoutMillis(1000);
        return properties;
    }

    private ResourceSnapshotHolder holder(int port, AtomicReference<String> bodyRef) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/auth/v1/internal/resource/snapshot", exchange -> {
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
        RestClient restClient = RestClient.builder().baseUrl("http://127.0.0.1:" + actualPort).build();
        return new ResourceSnapshotHolder(properties(actualPort), new MockEnvironment().withProperty(
                "spring.application.name", "whale-test"), null, restClient, objectMapper);
    }

    @Test
    @DisplayName("拉取成功：编译 API 资源并按方法与路径模板匹配")
    void shouldLoadAndMatchByPathPattern() throws Exception {
        AtomicReference<String> bodyRef = new AtomicReference<>(SNAPSHOT_BODY);
        ResourceSnapshotHolder holder = holder(0, bodyRef);

        assertThat(holder.reload()).isTrue();
        assertThat(holder.isLoaded()).isTrue();
        assertThat(holder.size()).isEqualTo(2);

        Optional<ResourceRule> ping = holder.match("GET", "/t/v1/ping");
        assertThat(ping).isPresent();
        assertThat(ping.get().accessMode()).isEqualTo("PERMISSION");
        assertThat(ping.get().permCodes()).containsExactly("sys:t:list");

        Optional<ResourceRule> item = holder.match("GET", "/t/v1/items/42");
        assertThat(item).isPresent();
        assertThat(item.get().resourceKey()).isEqualTo("whale-test:GET:/t/v1/items/{id}");
        assertThat(item.get().visibility()).isEqualTo("EXTERNAL");

        assertThat(holder.match("POST", "/t/v1/ping")).isEmpty();
        assertThat(holder.match("GET", "/t/v1/unknown")).isEmpty();
    }

    @Test
    @DisplayName("拉取失败：不标记已加载；已加载后失败保留旧快照")
    void shouldKeepOldSnapshotWhenReloadFails() throws Exception {
        AtomicReference<String> bodyRef = new AtomicReference<>(SNAPSHOT_BODY);
        ResourceSnapshotHolder holder = holder(0, bodyRef);

        assertThat(holder.reload()).isTrue();
        bodyRef.set("{\"code\":500,\"message\":\"error\",\"data\":null}");
        assertThat(holder.reload()).isFalse();
        assertThat(holder.isLoaded()).isTrue();
        assertThat(holder.size()).isEqualTo(2);
        assertThat(holder.match("GET", "/t/v1/ping")).isPresent();
    }

    @Test
    @DisplayName("首次拉取失败：loaded=false，供拦截器回落注解判权")
    void shouldStayNotLoadedWhenFirstReloadFails() throws Exception {
        AtomicReference<String> bodyRef = new AtomicReference<>("not-json");
        ResourceSnapshotHolder holder = holder(0, bodyRef);

        assertThat(holder.reload()).isFalse();
        assertThat(holder.isLoaded()).isFalse();
        assertThat(holder.size()).isZero();
        assertThat(holder.match("GET", "/t/v1/ping")).isEmpty();
    }
}
