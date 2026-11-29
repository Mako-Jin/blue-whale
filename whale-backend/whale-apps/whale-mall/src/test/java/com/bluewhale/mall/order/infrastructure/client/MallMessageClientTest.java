package com.bluewhale.mall.order.infrastructure.client;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.when;

/**
 * {@link MallMessageClient} 行为断言：本地 HttpServer 模拟 whale-message。
 *
 * <p>这个客户端是旁路：发不出去只能记 WARN，绝不能把异常抛回支付回调，
 * 所以「失败不抛」与「请求内容正确」一样重要。</p>
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MallMessageClientTest {

    /** 注册名：消息服务的真实注册名（曾经写成 whale-message 导致静默不发） */
    private static final String SERVICE_NAME = "whale-service-message";

    /** 捕获的最近一次请求 */
    record Captured(String path, byte[] body, Map<String, List<String>> headers) {
    }

    @Mock
    private DiscoveryClient discoveryClient;

    @Mock
    private ServiceInstance instance;

    private HttpServer server;

    private volatile Captured last;

    /** 收到的请求次数：用于断言「开关关闭 / 参数缺失时一个请求都不发」 */
    private final AtomicInteger hits = new AtomicInteger();

    @BeforeEach
    void setUp() throws IOException {
        server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/", this::handle);
        server.start();
        when(instance.getUri()).thenReturn(URI.create("http://127.0.0.1:" + server.getAddress().getPort()));
        when(discoveryClient.getInstances(SERVICE_NAME)).thenReturn(List.of(instance));
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    private void handle(HttpExchange exchange) throws IOException {
        hits.incrementAndGet();
        last = new Captured(exchange.getRequestURI().getPath(),
                exchange.getRequestBody().readAllBytes(), exchange.getRequestHeaders());
        json(exchange, "{\"code\":0,\"data\":{\"messageId\":9001}}");
    }

    private static void json(HttpExchange exchange, String body) {
        try {
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        } catch (IOException ex) {
            throw new java.io.UncheckedIOException(ex);
        }
    }

    /**
     * 构造被测客户端。
     *
     * @param enabled 支付成功通知开关
     * @return 客户端
     */
    private MallMessageClient client(boolean enabled) {
        return new MallMessageClient(discoveryClient, "", SERVICE_NAME, enabled, 2);
    }

    @Test
    @DisplayName("支付成功通知按模板发送站内信：模板编码/渠道/接收人/幂等键/租户头")
    void sendOrderPaidPostsTemplateRequest() {
        client(true).sendOrderPaid(1L, "MO20261129000001", new BigDecimal("39.80"), 7L);

        assertThat(hits.get()).isEqualTo(1);
        assertThat(last.path()).isEqualTo("/message/v1/internal/send");
        assertThat(last.headers().get("X-Tenant-Id")).containsExactly("1");
        String body = new String(last.body(), StandardCharsets.UTF_8);
        assertThat(body)
                // 用模板而不是拼中文：接收者语言由消息服务按 msg_template.locale 渲染
                .contains("\"templateCode\":\"MALL_ORDER_PAID\"")
                // 渠道必须是 INAPP（枚举里没有 IN_APP）
                .contains("\"channels\":[\"INAPP\"]")
                .contains("\"recipients\":[{\"userId\":7}]")
                .contains("\"tenantId\":1")
                .contains("\"bizType\":\"mall-order-paid\"")
                // 幂等键按订单号：同一订单重放不会被用户收到两条
                .contains("\"idempotencyKey\":\"mall-order-paid:MO20261129000001\"")
                .contains("\"orderNo\":\"MO20261129000001\"")
                .contains("\"amount\":\"39.80\"");
    }

    @Test
    @DisplayName("开关关闭时一个请求都不发")
    void sendOrderPaidSkippedWhenDisabled() {
        client(false).sendOrderPaid(1L, "MO20261129000001", new BigDecimal("39.80"), 7L);

        assertThat(hits.get()).isZero();
    }

    @Test
    @DisplayName("缺买家/订单号时跳过，不发出空接收人的请求")
    void sendOrderPaidSkippedWhenRecipientMissing() {
        MallMessageClient client = client(true);

        client.sendOrderPaid(1L, "MO20261129000001", new BigDecimal("39.80"), null);
        client.sendOrderPaid(1L, " ", new BigDecimal("39.80"), 7L);

        assertThat(hits.get()).isZero();
    }

    @Test
    @DisplayName("金额为空时也发（回落空串），不让模板渲染报错")
    void sendOrderPaidToleratesNullAmount() {
        client(true).sendOrderPaid(1L, "MO20261129000001", null, 7L);

        assertThat(hits.get()).isEqualTo(1);
        assertThat(new String(last.body(), StandardCharsets.UTF_8)).contains("\"amount\":\"\"");
    }

    @Test
    @DisplayName("消息服务不可用时只记日志，绝不抛回支付回调")
    void sendOrderPaidSwallowsUnavailableService() {
        when(discoveryClient.getInstances(SERVICE_NAME)).thenReturn(List.of());

        assertThatCode(() -> client(true).sendOrderPaid(1L, "MO20261129000001",
                new BigDecimal("39.80"), 7L)).doesNotThrowAnyException();
    }

    @Test
    @DisplayName("业务码非 0 时只记日志，绝不抛回支付回调")
    void sendOrderPaidSwallowsFailureCode() {
        server.removeContext("/");
        server.createContext("/", exchange -> {
            hits.incrementAndGet();
            exchange.getRequestBody().readAllBytes();
            json(exchange, "{\"code\":400,\"message\":\"没有可识别的消息渠道\"}");
        });

        assertThatCode(() -> client(true).sendOrderPaid(1L, "MO20261129000001",
                new BigDecimal("39.80"), 7L)).doesNotThrowAnyException();
        assertThat(hits.get()).isEqualTo(1);
    }
}
