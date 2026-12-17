package com.bluewhale.common.security.resource;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import tools.jackson.databind.json.JsonMapper;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * {@link ResourceReporter} 单测：上报体、失败退避重试、最终失败不抛异常。
 *
 * @author BlueWhale
 */
class ResourceReporterTest {

    private HttpServer server;

    private ResourceInventoryCollector collector;

    private final MockEnvironment environment = new MockEnvironment()
            .withProperty("spring.application.name", "whale-test");

    private final JsonMapper objectMapper = JsonMapper.builder().build();

    @BeforeEach
    void setUp() {
        collector = mock(ResourceInventoryCollector.class);
        when(collector.collect()).thenReturn(List.of(
                new ResourceReportItem("whale-test:GET:/t/v1/ping", "API", null, "GET", "/t/v1/ping",
                        "PingController#ping")));
    }

    @AfterEach
    void tearDown() {
        if (server != null) {
            server.stop(0);
        }
    }

    private ResourceReporterProperties properties(int port, int maxAttempts) {
        ResourceReporterProperties properties = new ResourceReporterProperties();
        properties.setEnabled(true);
        properties.setUrl("http://127.0.0.1:" + port);
        properties.setReportPath("/auth/v1/internal/resource/report");
        properties.setTimeoutMillis(1000);
        properties.setMaxAttempts(maxAttempts);
        properties.setInitialBackoffMillis(10L);
        return properties;
    }

    @Test
    @DisplayName("首次 503、第二次 200：重试成功并上报完整请求体")
    void shouldRetryAndSucceed() throws Exception {
        AtomicInteger calls = new AtomicInteger();
        AtomicReference<String> bodyRef = new AtomicReference<>();
        AtomicReference<String> pathRef = new AtomicReference<>();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/auth/v1/internal/resource/report", exchange -> {
            bodyRef.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            pathRef.set(exchange.getRequestURI().getPath());
            int status = calls.incrementAndGet() == 1 ? 503 : 200;
            byte[] resp = "{\"code\":200}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(status, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        server.start();
        ResourceReporter reporter = new ResourceReporter(properties(server.getAddress().getPort(), 3),
                collector, environment, objectMapper);

        assertThat(reporter.reportWithRetry()).isTrue();
        assertThat(calls.get()).isEqualTo(2);
        assertThat(pathRef.get()).isEqualTo("/auth/v1/internal/resource/report");
        assertThat(bodyRef.get())
                .contains("\"serviceName\":\"whale-test\"")
                .contains("\"resourceKey\":\"whale-test:GET:/t/v1/ping\"")
                .contains("\"checksum\":");
    }

    @Test
    @DisplayName("全部失败：按次数重试后返回 false，不抛异常")
    void shouldReturnFalseWithoutThrowingWhenAllAttemptsFail() throws Exception {
        AtomicInteger calls = new AtomicInteger();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            calls.incrementAndGet();
            exchange.sendResponseHeaders(500, -1);
            exchange.close();
        });
        server.start();
        ResourceReporter reporter = new ResourceReporter(properties(server.getAddress().getPort(), 2),
                collector, environment, objectMapper);

        assertThat(reporter.reportWithRetry()).isFalse();
        assertThat(calls.get()).isEqualTo(2);
    }

    @Test
    @DisplayName("未采集到资源：不请求、不抛异常")
    void shouldSkipWhenNoResources() {
        when(collector.collect()).thenReturn(List.of());
        ResourceReporter reporter = new ResourceReporter(properties(1, 1), collector, environment, objectMapper);
        assertThat(reporter.reportWithRetry()).isFalse();
    }

    @Test
    @DisplayName("run()：异步提交后立即返回，不阻塞启动")
    void shouldReturnImmediatelyOnRun() {
        ResourceReporterProperties properties = properties(1, 1);
        properties.setTimeoutMillis(500);
        properties.setEnabled(false);
        ResourceReporter reporter = new ResourceReporter(properties, collector, environment, objectMapper);
        long start = System.currentTimeMillis();
        reporter.run(null);
        assertThat(System.currentTimeMillis() - start).isLessThan(200L);
        reporter.shutdown();
    }
}
