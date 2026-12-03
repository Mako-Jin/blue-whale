package com.bluewhale.crm.common.infrastructure;

import com.bluewhale.crm.common.CrmDataScope;
import com.bluewhale.crm.config.CrmDataScopeProperties;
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
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/**
 * {@link AuthDataScopeResolver} 单元测试：响应解析、缓存与失败降级。
 *
 * <p>解析是这条链路上唯一有分支的地方（数字/字符串、层级拼写、串号），
 * 因此逐项覆盖；缓存只验证「第二次不发请求」，避免把 TTL 实现细节写进断言。</p>
 *
 * @author BlueWhale
 */
@DisplayName("AuthDataScopeResolver 数据范围解析")
class AuthDataScopeResolverTest {

    /** auth 数据范围地址 */
    private static final String EXPECTED_URI = "http://auth.test/user/v1/internal/7/data-scope";

    /** 服务发现客户端 */
    private DiscoveryClient discoveryClient;

    /** 解析配置 */
    private CrmDataScopeProperties properties;

    /** Mock HTTP 服务端 */
    private MockRestServiceServer server;

    /** 被测解析器 */
    private AuthDataScopeResolver resolver;

    @BeforeEach
    void setUp() {
        discoveryClient = mock(DiscoveryClient.class);
        ServiceInstance instance = mock(ServiceInstance.class);
        when(instance.getUri()).thenReturn(URI.create("http://auth.test"));
        when(discoveryClient.getInstances("whale-service-auth")).thenReturn(List.of(instance));
        properties = new CrmDataScopeProperties();
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        resolver = new AuthDataScopeResolver(discoveryClient, properties, builder.build());
    }

    @Test
    @DisplayName("解析部门子树与层级，且第二次命中缓存")
    void parsesAndCaches() {
        server.expect(requestTo(EXPECTED_URI))
                .andRespond(withSuccess("""
                        {"code":0,"data":{"userId":7,"deptId":10,"deptIds":[10,11,12],
                        "roleCodes":["crm_sales"],"scope":"DEPT_AND_CHILD"}}
                        """, MediaType.APPLICATION_JSON));

        Optional<CrmDataScope> first = resolver.resolve(7L);
        Optional<CrmDataScope> second = resolver.resolve(7L);

        assertTrue(first.isPresent());
        assertEquals(CrmDataScope.Level.DEPT_AND_CHILD, first.get().getLevel());
        assertEquals(3, first.get().getDeptIds().size());
        assertTrue(first.get().containsDept(12L));
        assertEquals(first.get().getLevel(), second.orElseThrow().getLevel());
        server.verify();
    }

    @Test
    @DisplayName("响应串号按不可用处理")
    void userIdMismatchIsRejected() {
        server.expect(requestTo(EXPECTED_URI))
                .andRespond(withSuccess("""
                        {"code":0,"data":{"userId":8,"deptId":10,"deptIds":[10],"scope":"ALL"}}
                        """, MediaType.APPLICATION_JSON));

        assertFalse(resolver.resolve(7L).isPresent());
    }

    @Test
    @DisplayName("业务码非成功按不可用处理")
    void failureCodeIsRejected() {
        server.expect(requestTo(EXPECTED_URI))
                .andRespond(withSuccess("{\"code\":404,\"message\":\"用户不存在\"}",
                        MediaType.APPLICATION_JSON));

        assertFalse(resolver.resolve(7L).isPresent());
    }

    @Test
    @DisplayName("未知层级按本人处理，不放大权限")
    void unknownScopeFallsBackToSelf() {
        server.expect(requestTo(EXPECTED_URI))
                .andRespond(withSuccess("""
                        {"code":0,"data":{"userId":7,"deptId":10,"deptIds":[10],"scope":"EVERYTHING"}}
                        """, MediaType.APPLICATION_JSON));

        CrmDataScope scope = resolver.resolve(7L).orElseThrow();

        assertEquals(CrmDataScope.Level.SELF, scope.getLevel());
        assertFalse(scope.all());
    }

    @Test
    @DisplayName("服务发现为空时降级，失败结果负缓存避免重复探测")
    void discoveryEmptyDegradesAndCachesFailure() {
        when(discoveryClient.getInstances("whale-service-auth")).thenReturn(List.of());

        assertFalse(resolver.resolve(7L).isPresent());
        assertFalse(resolver.resolve(7L).isPresent());
        verify(discoveryClient, times(1)).getInstances("whale-service-auth");
    }
}
