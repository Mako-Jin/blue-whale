package com.bluewhale.erp.analytics.infrastructure.client;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.client.discovery.DiscoveryClient;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

/**
 * {@link ReportNotificationClient} 真实 HTTP 联调测试。
 *
 * <p>用 JDK 内置 {@link HttpServer} 模拟 whale-message 内网接口，校验请求体映射、
 * 业务失败与 HTTP 异常的返回值语义。</p>
 *
 * @author BlueWhale
 */
class ReportNotificationClientTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    private final AtomicReference<String> lastBody = new AtomicReference<>();

    private final AtomicInteger hitCount = new AtomicInteger();

    private HttpServer server;

    private int port;

    private volatile int responseStatus = 200;

    private volatile String responseBody = "{\"code\":0}";

    @BeforeEach
    void setUp() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/message/v1/internal/send", exchange -> {
            hitCount.incrementAndGet();
            lastBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] response = responseBody.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(responseStatus, response.length);
            exchange.getResponseBody().write(response);
            exchange.close();
        });
        server.start();
        port = server.getAddress().getPort();
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    @Test
    @DisplayName("站内渠道映射 INAPP、接收人转用户ID并携带幂等键")
    void shouldSendMappedInternalChannel() throws IOException {
        ReportSchedule schedule = schedule("INTERNAL", "1001,1002");

        assertTrue(client(true).notifyExecuted(schedule, report(), LocalDateTime.of(2026, 12, 2, 8, 0)));

        assertEquals(1, hitCount.get());
        Map<String, Object> body = objectMapper.readValue(lastBody.get(), new TypeReference<>() {
        });
        assertEquals(1, body.get("tenantId"));
        assertEquals("erp-report-schedule", body.get("bizType"));
        assertEquals("ERP_REPORT_SCHEDULE_RUN", body.get("templateCode"));
        assertEquals("erp-report-schedule:SCH-001:20261202080000", body.get("idempotencyKey"));
        assertEquals(List.of("INAPP"), body.get("channels"));
        assertEquals(2, ((List<?>) body.get("recipients")).size());
    }

    @Test
    @DisplayName("邮件渠道映射 EMAIL 且接收人为邮箱")
    void shouldSendMappedEmailChannel() throws IOException {
        ReportSchedule schedule = schedule("EMAIL", "a@example.com");

        assertTrue(client(true).notifyExecuted(schedule, report(), LocalDateTime.of(2026, 12, 2, 8, 0)));

        Map<String, Object> body = objectMapper.readValue(lastBody.get(), new TypeReference<>() {
        });
        assertEquals(List.of("EMAIL"), body.get("channels"));
        assertEquals(List.of(Map.of("email", "a@example.com")), body.get("recipients"));
    }

    @Test
    @DisplayName("业务码非 0 返回 false 供重试")
    void shouldReturnFalseOnBusinessFailure() {
        responseBody = "{\"code\":500}";

        assertFalse(client(true).notifyExecuted(schedule("MESSAGE", "1001"), report(),
                LocalDateTime.of(2026, 12, 2, 8, 0)));
        assertEquals(1, hitCount.get());
    }

    @Test
    @DisplayName("HTTP 5xx 返回 false 供重试")
    void shouldReturnFalseOnHttpError() {
        responseStatus = 500;
        responseBody = "{\"code\":500,\"message\":\"boom\"}";

        assertFalse(client(true).notifyExecuted(schedule("MESSAGE", "1001"), report(),
                LocalDateTime.of(2026, 12, 2, 8, 0)));
    }

    @Test
    @DisplayName("通知关闭时不发请求且视为成功")
    void shouldSkipWhenDisabled() {
        assertTrue(client(false).notifyExecuted(schedule("INTERNAL", "1001"), report(),
                LocalDateTime.of(2026, 12, 2, 8, 0)));
        assertEquals(0, hitCount.get());
    }

    @Test
    @DisplayName("接收人全部无效时不发请求且视为无需投递")
    void shouldSkipWhenRecipientsInvalid() {
        assertTrue(client(true).notifyExecuted(schedule("EMAIL", "not-an-email"), report(),
                LocalDateTime.of(2026, 12, 2, 8, 0)));
        assertEquals(0, hitCount.get());
    }

    private ReportNotificationClient client(boolean enabled) {
        return new ReportNotificationClient(mock(DiscoveryClient.class),
                "http://127.0.0.1:" + port, "whale-service-message", enabled, 3L);
    }

    private ReportSchedule schedule(String channel, String recipients) {
        ReportSchedule schedule = new ReportSchedule();
        schedule.setScheduleNo("SCH-001");
        schedule.setScheduleName("销售日报");
        schedule.setReportNo("RPT-001");
        schedule.setChannel(channel);
        schedule.setRecipients(recipients);
        return schedule;
    }

    private ReportDefinition report() {
        ReportDefinition definition = new ReportDefinition();
        definition.setReportNo("RPT-001");
        definition.setReportName("销售日报");
        return definition;
    }
}
