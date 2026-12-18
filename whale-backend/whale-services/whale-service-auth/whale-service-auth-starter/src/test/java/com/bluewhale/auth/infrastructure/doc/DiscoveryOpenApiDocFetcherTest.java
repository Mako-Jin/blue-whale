package com.bluewhale.auth.infrastructure.doc;

import com.bluewhale.auth.infrastructure.config.ApiDocAggregateProperties;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.net.URI;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/**
 * {@link DiscoveryOpenApiDocFetcher} 单元测试：地址解析（显式覆盖/本服务/服务发现）与短时缓存。
 *
 * @author BlueWhale
 */
@DisplayName("DiscoveryOpenApiDocFetcher OpenAPI 文档拉取")
class DiscoveryOpenApiDocFetcherTest {

    private DiscoveryClient discoveryClient;
    private ApiDocAggregateProperties properties;
    private MockRestServiceServer server;
    private RestClient.Builder builder;

    @BeforeEach
    void setUp() {
        discoveryClient = mock(DiscoveryClient.class);
        properties = new ApiDocAggregateProperties();
        builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
    }

    private DiscoveryOpenApiDocFetcher fetcher() {
        return new DiscoveryOpenApiDocFetcher(discoveryClient, properties, builder.build(),
                "whale-service-auth", "8081");
    }

    @Test
    @DisplayName("服务发现解析实例地址并拉取 /v3/api-docs，第二次命中缓存")
    void fetchesViaDiscoveryAndCaches() {
        ServiceInstance instance = mock(ServiceInstance.class);
        when(instance.getUri()).thenReturn(URI.create("http://file.test:8082/"));
        when(discoveryClient.getInstances("whale-service-file")).thenReturn(List.of(instance));
        server.expect(requestTo("http://file.test:8082/v3/api-docs"))
                .andRespond(withSuccess("{\"openapi\":\"3.1.0\",\"paths\":{}}", MediaType.APPLICATION_JSON));

        DiscoveryOpenApiDocFetcher fetcher = fetcher();
        Map<String, Object> first = fetcher.fetch("whale-service-file");
        Map<String, Object> second = fetcher.fetch("whale-service-file");

        assertEquals("3.1.0", first.get("openapi"));
        assertEquals(first, second);
        server.verify();
    }

    @Test
    @DisplayName("显式 base-urls 覆盖优先于服务发现")
    void explicitBaseUrlWins() {
        properties.getBaseUrls().put("whale-service-file", "http://10.0.0.5:8082");
        server.expect(requestTo("http://10.0.0.5:8082/v3/api-docs"))
                .andRespond(withSuccess("{\"openapi\":\"3.1.0\"}", MediaType.APPLICATION_JSON));

        assertEquals("3.1.0", fetcher().fetch("whale-service-file").get("openapi"));
        server.verify();
    }

    @Test
    @DisplayName("本服务直接走本地端口，不依赖服务发现")
    void localServiceUsesLocalPort() {
        server.expect(requestTo("http://127.0.0.1:8081/v3/api-docs"))
                .andRespond(withSuccess("{\"openapi\":\"3.1.0\"}", MediaType.APPLICATION_JSON));

        assertEquals("3.1.0", fetcher().fetch("whale-service-auth").get("openapi"));
        server.verify();
    }

    @Test
    @DisplayName("服务未注册或聚合关闭时抛业务异常")
    void rejectsUnavailableServiceOrDisabled() {
        when(discoveryClient.getInstances("whale-service-unknown")).thenReturn(List.of());
        assertThrows(BizException.class, () -> fetcher().fetch("whale-service-unknown"));

        properties.setEnabled(false);
        assertThrows(BizException.class, () -> fetcher().fetch("whale-service-auth"));
    }
}
