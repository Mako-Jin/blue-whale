package com.bluewhale.common.security;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.security.resource.ResourceSnapshotHolder;
import com.bluewhale.common.web.WebHeaders;
import com.sun.net.httpserver.HttpServer;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.method.HandlerMethod;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.io.OutputStream;
import java.lang.reflect.Method;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * 通用拦截器资源驱动判权单测（B1 试点服务）：治理状态分支、注解一致性、快照未加载回落。
 *
 * @author BlueWhale
 */
class RequirePermissionInterceptorResourceDrivenTest {

    /** 快照响应：覆盖全部治理状态 */
    private static final String SNAPSHOT_BODY = "{\"code\":0,\"message\":\"ok\",\"data\":["
            + rule("GET", "/t/v1/list", "PERMISSION", "[\"sys:t:list\"]") + ","
            + rule("GET", "/t/v1/other", "PERMISSION", "[\"sys:t:other\"]") + ","
            + rule("GET", "/t/v1/open", "AUTHENTICATED", "[]") + ","
            + rule("GET", "/t/v1/public", "WHITELIST", "[]") + ","
            + rule("GET", "/t/v1/ungoverned", "UNGOVERNED", "[]")
            + "]}";

    private HttpServer server;

    private ResourceSnapshotHolder holder;

    private ResourceDrivenProperties resourceDrivenProperties;

    private SimpleMeterRegistry meterRegistry;

    private RequirePermissionInterceptor interceptor;

    @AfterEach
    void tearDown() {
        if (holder != null) {
            holder.shutdown();
        }
        if (server != null) {
            server.stop(0);
        }
    }

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/auth/v1/internal/resource/snapshot", exchange -> {
            byte[] resp = SNAPSHOT_BODY.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, resp.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(resp);
            }
        });
        server.start();
        int port = server.getAddress().getPort();
        resourceDrivenProperties = new ResourceDrivenProperties();
        resourceDrivenProperties.setEnabled(true);
        resourceDrivenProperties.setServiceName("whale-test");
        resourceDrivenProperties.setAuthUrl("http://127.0.0.1:" + port);
        resourceDrivenProperties.setTimeoutMillis(1000);
        @SuppressWarnings("unchecked")
        ObjectProvider<SnapshotBroadcast> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(null);
        holder = new ResourceSnapshotHolder(resourceDrivenProperties,
                new MockEnvironment().withProperty("spring.application.name", "whale-test"),
                provider.getIfAvailable(), mapperProvider());
        assertThat(holder.reload()).isTrue();
        meterRegistry = new SimpleMeterRegistry();
        interceptor = new RequirePermissionInterceptor(new PermissionHeaderProperties(),
                resourceDrivenProperties, holder, meterRegistry);
    }

    @SuppressWarnings("unchecked")
    private static ObjectProvider<ObjectMapper> mapperProvider() {
        ObjectProvider<ObjectMapper> provider = mock(ObjectProvider.class);
        when(provider.getObject()).thenReturn(JsonMapper.builder().build());
        return provider;
    }

    private static String rule(String method, String path, String mode, String codes) {
        return "{\"resourceKey\":\"whale-test:" + method + ":" + path + "\",\"resourceType\":\"API\","
                + "\"httpMethod\":\"" + method + "\",\"pathPattern\":\"" + path + "\","
                + "\"accessMode\":\"" + mode + "\",\"visibility\":\"INTERNAL\",\"permCodes\":" + codes + "}";
    }

    @Test
    @DisplayName("PERMISSION：码头含绑定权限码放行，不含则 403，super_admin 旁路")
    void shouldJudgePermissionMode() throws Exception {
        MockHttpServletRequest granted = request("/t/v1/list", WebHeaders.PERMISSION_CODES, "sys:t:list");
        assertThat(interceptor.preHandle(granted, new MockHttpServletResponse(), handler("protectedEndpoint")))
                .isTrue();

        MockHttpServletRequest denied = request("/t/v1/list", WebHeaders.PERMISSION_CODES, "sys:other:list");
        assertForbidden(denied, "protectedEndpoint");

        MockHttpServletRequest superAdmin = request("/t/v1/list", WebHeaders.PERMISSION_CODES, "super_admin");
        assertThat(interceptor.preHandle(superAdmin, new MockHttpServletResponse(), handler("protectedEndpoint")))
                .isTrue();
    }

    @Test
    @DisplayName("AUTHENTICATED：有 X-User-Id 放行，缺失抛 UNAUTHORIZED")
    void shouldJudgeAuthenticatedMode() throws Exception {
        MockHttpServletRequest loggedIn = request("/t/v1/open", WebHeaders.USER_ID, "1001");
        assertThat(interceptor.preHandle(loggedIn, new MockHttpServletResponse(), handler("emptyAnnotationEndpoint")))
                .isTrue();

        MockHttpServletRequest anonymous = request("/t/v1/open", null, null);
        assertThatThrownBy(() -> interceptor.preHandle(anonymous, new MockHttpServletResponse(),
                handler("emptyAnnotationEndpoint")))
                .isInstanceOf(BizException.class)
                .satisfies(exception -> assertThat(((BizException) exception).getCode())
                        .isEqualTo(ErrorCode.UNAUTHORIZED.getCode()));
    }

    @Test
    @DisplayName("WHITELIST：无注解资源直接放行；UNGOVERNED：无注解资源 fail-closed 403")
    void shouldJudgeWhitelistAndUngoverned() throws Exception {
        MockHttpServletRequest whitelisted = request("/t/v1/public", null, null);
        assertThat(interceptor.preHandle(whitelisted, new MockHttpServletResponse(), handler("openEndpoint")))
                .isTrue();

        MockHttpServletRequest ungoverned = request("/t/v1/ungoverned", null, null);
        assertForbidden(ungoverned, "openEndpoint");
        assertThat(meterRegistry.counter(RequirePermissionInterceptor.METRIC_NAME, "result", "ungoverned")
                .count()).isEqualTo(1.0);
    }

    @Test
    @DisplayName("注解与资源绑定不一致：fail-closed 403 并记 mismatch 指标")
    void shouldFailClosedOnAnnotationMismatch() throws Exception {
        MockHttpServletRequest request = request("/t/v1/other", WebHeaders.PERMISSION_CODES, "sys:t:list");
        assertForbidden(request, "protectedEndpoint");
        assertThat(meterRegistry.counter(RequirePermissionInterceptor.METRIC_NAME, "result", "mismatch")
                .count()).isEqualTo(1.0);
    }

    @Test
    @DisplayName("带注解但缺资源行：fail-closed 403 并记 missing 指标；无注解无资源放行")
    void shouldFailClosedOnMissingResource() throws Exception {
        MockHttpServletRequest missing = request("/t/v1/missing", WebHeaders.PERMISSION_CODES, "sys:t:list");
        assertForbidden(missing, "protectedEndpoint");
        assertThat(meterRegistry.counter(RequirePermissionInterceptor.METRIC_NAME, "result", "missing")
                .count()).isEqualTo(1.0);

        MockHttpServletRequest free = request("/t/v1/free", null, null);
        assertThat(interceptor.preHandle(free, new MockHttpServletResponse(), handler("openEndpoint")))
                .isTrue();
    }

    @Test
    @DisplayName("快照未加载成功：回落注解路径，不影响已登录接口可用性")
    void shouldFallbackToAnnotationPathWhenSnapshotNotLoaded() throws Exception {
        ResourceDrivenProperties props = new ResourceDrivenProperties();
        props.setEnabled(true);
        props.setServiceName("whale-test");
        @SuppressWarnings("unchecked")
        ObjectProvider<SnapshotBroadcast> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(null);
        ResourceSnapshotHolder notLoaded = new ResourceSnapshotHolder(props,
                new MockEnvironment().withProperty("spring.application.name", "whale-test"),
                provider.getIfAvailable(), mapperProvider());
        RequirePermissionInterceptor fallback = new RequirePermissionInterceptor(new PermissionHeaderProperties(),
                props, notLoaded, null);

        MockHttpServletRequest granted = request("/t/v1/list", WebHeaders.PERMISSION_CODES, "sys:t:list");
        assertThat(fallback.preHandle(granted, new MockHttpServletResponse(), handler("protectedEndpoint")))
                .isTrue();

        MockHttpServletRequest denied = request("/t/v1/list", WebHeaders.PERMISSION_CODES, "sys:other:list");
        assertThatThrownBy(() -> fallback.preHandle(denied, new MockHttpServletResponse(),
                handler("protectedEndpoint")))
                .isInstanceOf(BizException.class)
                .satisfies(exception -> assertThat(((BizException) exception).getCode())
                        .isEqualTo(ErrorCode.FORBIDDEN.getCode()));
    }

    private void assertForbidden(MockHttpServletRequest request, String methodName) throws Exception {
        assertThatThrownBy(() -> interceptor.preHandle(request, new MockHttpServletResponse(),
                handler(methodName)))
                .isInstanceOf(BizException.class)
                .satisfies(exception -> assertThat(((BizException) exception).getCode())
                        .isEqualTo(ErrorCode.FORBIDDEN.getCode()));
    }

    private static MockHttpServletRequest request(String path, String headerName, String headerValue) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setMethod("GET");
        request.setRequestURI(path);
        if (headerName != null) {
            request.addHeader(headerName, headerValue);
        }
        return request;
    }

    private static HandlerMethod handler(String methodName) throws NoSuchMethodException {
        Method method = SampleController.class.getMethod(methodName);
        return new HandlerMethod(new SampleController(), method);
    }

    /** 样例控制器 */
    static class SampleController {

        /** 受保护方法 */
        @RequirePermission("sys:t:list")
        public void protectedEndpoint() {
        }

        /** 仅需登录方法 */
        @RequirePermission
        public void emptyAnnotationEndpoint() {
        }

        /** 无注解方法 */
        public void openEndpoint() {
        }
    }
}
