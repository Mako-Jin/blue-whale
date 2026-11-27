package com.bluewhale.message.support;

import com.bluewhale.message.config.MessageLocaleProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/**
 * {@link AuthUserLocaleClient} 用户语言客户端单元测试。
 *
 * <p>核心口径：语言是展示层旁路，任何失败都折算成「未配置」并回落默认语言，
 * 绝不因为 auth 抖动把消息拦下。</p>
 *
 * @author BlueWhale
 */
class AuthUserLocaleClientTest {

    private static final String RESOLVE_URL =
            "http://127.0.0.1:8081/user/v1/internal/config/locale/batch-resolve";

    private final MessageLocaleProperties properties = new MessageLocaleProperties();

    private final RestClient.Builder builder = RestClient.builder();

    private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

    private final AuthUserLocaleClient client = new AuthUserLocaleClient(
            properties, new ObjectMapper(), builder.build());

    @Test
    @DisplayName("解析 auth 响应并归一化语言标签")
    void shouldParseAndNormalizeLocales() {
        server.expect(requestTo(RESOLVE_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"code\":0,\"data\":[{\"userId\":11,\"locale\":\"en-US\"},"
                                + "{\"userId\":12,\"locale\":\"zh_CN\"}]}",
                        MediaType.APPLICATION_JSON));

        Map<Long, String> locales = client.resolveBatch(1L, List.of(11L, 12L));

        assertEquals(Map.of(11L, "en-US", 12L, "zh-CN"), locales);
        server.verify();
    }

    @Test
    @DisplayName("业务码非 0 时按未配置处理，不抛异常")
    void shouldReturnEmptyOnBusinessFailure() {
        server.expect(requestTo(RESOLVE_URL))
                .andRespond(withSuccess("{\"code\":500,\"message\":\"db down\"}",
                        MediaType.APPLICATION_JSON));

        assertTrue(client.resolveBatch(1L, List.of(11L)).isEmpty());
    }

    @Test
    @DisplayName("auth 不可用时按未配置处理，不阻断投递")
    void shouldReturnEmptyOnHttpError() {
        server.expect(requestTo(RESOLVE_URL))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        assertTrue(client.resolveBatch(1L, List.of(11L)).isEmpty());
    }

    @Test
    @DisplayName("不受支持的语言被丢弃，由调用方回落默认语言")
    void shouldDropUnsupportedLocale() {
        server.expect(requestTo(RESOLVE_URL))
                .andRespond(withSuccess("{\"code\":0,\"data\":[{\"userId\":11,\"locale\":\"fr-FR\"}]}",
                        MediaType.APPLICATION_JSON));

        assertTrue(client.resolveBatch(1L, List.of(11L)).isEmpty());
    }

    @Test
    @DisplayName("超过批量上限时分批调用，结果合并")
    void shouldSplitBatches() {
        properties.setBatchSize(2);
        server.expect(requestTo(RESOLVE_URL))
                .andRespond(withSuccess("{\"code\":0,\"data\":[{\"userId\":1,\"locale\":\"zh-CN\"},"
                        + "{\"userId\":2,\"locale\":\"en-US\"}]}", MediaType.APPLICATION_JSON));
        server.expect(requestTo(RESOLVE_URL))
                .andRespond(withSuccess("{\"code\":0,\"data\":[{\"userId\":3,\"locale\":\"en-US\"}]}",
                        MediaType.APPLICATION_JSON));

        Map<Long, String> locales = client.resolveBatch(1L, List.of(1L, 2L, 3L));

        assertEquals(Map.of(1L, "zh-CN", 2L, "en-US", 3L, "en-US"), locales);
        server.verify();
    }

    @Test
    @DisplayName("租户缺失或用户列表为空时不发起调用")
    void shouldSkipWithoutTenantOrUsers() {
        assertTrue(client.resolveBatch(null, List.of(1L)).isEmpty());
        assertTrue(client.resolveBatch(1L, List.of()).isEmpty());
        server.verify();
    }
}
