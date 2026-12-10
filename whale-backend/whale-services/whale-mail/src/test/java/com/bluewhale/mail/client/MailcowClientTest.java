package com.bluewhale.mail.client;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.mail.config.MailProperties;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Mailcow 客户端测试：用本地 HTTP 服务覆盖「空数组 / 有数据 / 404 / 500」四种响应。
 *
 * <p>Mailcow 对不存在的邮箱返回 200 + 空数组，只按状态码判定会误判为存在，
 * 这是代开流程「永久卡在已存在」的根因。</p>
 *
 * @author BlueWhale
 */
class MailcowClientTest {

    private static final String API_KEY = "test-api-key";

    private HttpServer server;

    private MailProperties properties;

    private MailcowClient client;

    @BeforeEach
    void setUp() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/api/v1/get/mailbox/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            Response response;
            if (!API_KEY.equals(exchange.getRequestHeaders().getFirst("X-API-Key"))) {
                response = new Response(401, "{}");
            } else if (path.endsWith("/full@example.com")) {
                response = new Response(200, "[{\"local_part\":\"full\"}]");
            } else if (path.endsWith("/gone@example.com")) {
                response = new Response(404, "{}");
            } else if (path.endsWith("/boom@example.com")) {
                response = new Response(500, "{}");
            } else {
                response = new Response(200, "[]");
            }
            byte[] bytes = response.body().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(response.status(), bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
        server.createContext("/api/v1/get/status/version", exchange -> {
            Response response = API_KEY.equals(exchange.getRequestHeaders().getFirst("X-API-Key"))
                    ? new Response(200, "{\"version\":\"2026-11\"}")
                    : new Response(401, "{}");
            byte[] bytes = response.body().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(response.status(), bytes.length);
            try (OutputStream out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
        server.start();

        properties = new MailProperties();
        MailProperties.Mailcow config = properties.getMailcow();
        config.setEnabled(true);
        config.setApiKey(API_KEY);
        // 故意带尾斜杠，顺带覆盖基址归一化
        config.setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort() + "/");
        client = new MailcowClient(properties);
    }

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    @DisplayName("200 + 空数组表示邮箱不存在")
    void shouldTreatEmptyArrayAsAbsent() {
        assertFalse(client.exists("empty@example.com"));
    }

    @Test
    @DisplayName("200 + 非空数组表示邮箱存在")
    void shouldTreatNonEmptyArrayAsPresent() {
        assertTrue(client.exists("full@example.com"));
    }

    @Test
    @DisplayName("404 也表示不存在")
    void shouldTreatNotFoundAsAbsent() {
        assertFalse(client.exists("gone@example.com"));
    }

    @Test
    @DisplayName("其它状态码不能被当成不存在，需抛业务异常")
    void shouldThrowOnServerError() {
        assertThrows(BizException.class, () -> client.exists("boom@example.com"));
    }

    @Test
    @DisplayName("未启用时不发请求直接返回不存在")
    void shouldReturnFalseWhenDisabled() {
        properties.getMailcow().setEnabled(false);
        assertFalse(client.exists("full@example.com"));
    }

    @Test
    @DisplayName("启动探测返回 Mailcow 版本")
    void shouldProbeVersion() {
        assertEquals("2026-11", client.probe());
    }

    @Test
    @DisplayName("Key 无效时探测抛业务异常")
    void shouldFailProbeWithWrongKey() {
        MailcowClient wrongKeyClient = new MailcowClient(newProperties("wrong-key"));

        assertThrows(BizException.class, wrongKeyClient::probe);
    }

    @Test
    @DisplayName("未启用时探测直接拒绝")
    void shouldRejectProbeWhenDisabled() {
        properties.getMailcow().setEnabled(false);

        assertThrows(BizException.class, () -> client.probe());
    }

    /**
     * 构造指向本地服务的配置
     *
     * @param apiKey API Key
     * @return 配置
     */
    private MailProperties newProperties(String apiKey) {
        MailProperties props = new MailProperties();
        MailProperties.Mailcow config = props.getMailcow();
        config.setEnabled(true);
        config.setApiKey(apiKey);
        config.setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort() + "/");
        return props;
    }

    /**
     * 本地服务响应
     *
     * @param status 状态码
     * @param body 响应体
     */
    private record Response(int status, String body) {
    }
}
