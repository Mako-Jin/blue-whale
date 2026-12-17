package com.bluewhale.auth.infrastructure.security;

import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import com.bluewhale.auth.domain.repository.RoleRepository;
import com.bluewhale.auth.infrastructure.config.ResourceDrivenProperties;
import com.bluewhale.auth.infrastructure.config.SuperAdminProperties;
import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.method.HandlerMethod;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.function.Supplier;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * 资源驱动判权（P4 / B0 auth 自证）单测：快照匹配、治理状态分支、注解一致性 fail-closed。
 *
 * @author BlueWhale
 */
class PermissionInterceptorResourceDrivenTest {

    private static final long USER_ID = 9L;
    private static final String SERVICE = "whale-service-auth";
    private static final String PERM = "sys:permission:list";

    private ResourceRepository resourceRepository;
    private RoleRepository roleRepository;
    private PermissionCache permissionCache;
    private ResourceDrivenProperties drivenProperties;
    private ResourceSnapshotHolder holder;
    private PermissionInterceptor interceptor;
    private SimpleMeterRegistry meterRegistry;
    private HttpServletRequest request;
    private HttpServletResponse response;

    /** 测试控制器：承载各类注解方法 */
    static class DemoController {
        @RequirePermission(PERM)
        public void list() {
        }

        @RequirePermission
        public void me() {
        }

        public void login() {
        }

        public void health() {
        }
    }

    private static ResourceAggregate api(String method, String path, String mode, List<String> codes) {
        return ResourceAggregate.reconstitute(null, SERVICE + ":" + method + ":" + path,
                ResourceAggregate.TYPE_API, null, SERVICE, method, path, "测试资源",
                ResourceAggregate.SOURCE_MANIFEST, mode, ResourceAggregate.VISIBILITY_INTERNAL, 1,
                null, null, null, null, codes);
    }

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() throws Exception {
        resourceRepository = mock(ResourceRepository.class);
        roleRepository = mock(RoleRepository.class);
        permissionCache = mock(PermissionCache.class);
        drivenProperties = new ResourceDrivenProperties();
        drivenProperties.setEnabled(true);
        drivenProperties.setServiceName(SERVICE);
        when(resourceRepository.findEnabledByService(SERVICE)).thenReturn(List.of(
                api("GET", "/permission/v1/page", "PERMISSION", List.of(PERM)),
                api("GET", "/permission/v1/{id}", "PERMISSION", List.of(PERM)),
                api("GET", "/auth/v1/me", "AUTHENTICATED", List.of()),
                api("POST", "/auth/v1/login", "WHITELIST", List.of()),
                api("GET", "/auth/v1/ungoverned", "UNGOVERNED", List.of()),
                api("GET", "/auth/v1/mismatch", "PERMISSION", List.of("sys:other:code"))));
        ObjectProvider<org.redisson.api.RedissonClient> redissonProvider = mock(ObjectProvider.class);
        holder = new ResourceSnapshotHolder(resourceRepository, drivenProperties, redissonProvider);
        holder.reload();
        interceptor = new PermissionInterceptor(permissionCache, roleRepository, new SuperAdminProperties(),
                drivenProperties, holder);
        meterRegistry = new SimpleMeterRegistry();
        interceptor.setMeterRegistry(meterRegistry);
        request = mock(HttpServletRequest.class);
        response = mock(HttpServletResponse.class);
    }

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    private static HandlerMethod handler(String methodName) throws NoSuchMethodException {
        return new HandlerMethod(new DemoController(), DemoController.class.getMethod(methodName));
    }

    private void mockRequest(String verb, String uri) {
        when(request.getMethod()).thenReturn(verb);
        when(request.getRequestURI()).thenReturn(uri);
        when(request.getContextPath()).thenReturn("");
    }

    private static void authenticateAs(List<String> authorities) {
        List<SimpleGrantedAuthority> granted = authorities.stream().map(SimpleGrantedAuthority::new).toList();
        LoginUser principal = new LoginUser(1L, USER_ID, "tester", "pwd", "T", List.of(), true);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, granted));
    }

    private double count(String result) {
        var counter = meterRegistry.find(PermissionInterceptor.METRIC_NAME).tag("result", result).counter();
        return counter == null ? 0d : counter.count();
    }

    @Test
    @DisplayName("快照匹配：路径变量 {id} 命中，方法不同不命中")
    void holderShouldMatchPathVariableAndMethod() {
        assertTrue(holder.match("GET", "/permission/v1/123").isPresent());
        assertTrue(holder.match("POST", "/permission/v1/123").isEmpty());
        assertTrue(holder.match("GET", "/not/exist").isEmpty());
    }

    @Test
    @DisplayName("PERMISSION：拥有绑定权限码放行；无码 403")
    void permissionModeShouldCheckBoundCodes() throws Exception {
        mockRequest("GET", "/permission/v1/page");

        authenticateAs(List.of("other:code"));
        when(permissionCache.getPermissionCodes(eq(USER_ID), any())).thenAnswer(invocation -> {
            Supplier<List<String>> loader = invocation.getArgument(1);
            return new LinkedHashSet<>(loader.get());
        });
        when(roleRepository.listPermissionCodesByUserId(USER_ID)).thenReturn(List.of());
        BizException denied = assertThrows(BizException.class,
                () -> interceptor.preHandle(request, response, handler("list")));
        assertEquals(ErrorCode.FORBIDDEN.getCode(), denied.getCode());
        assertEquals(1.0d, count("deny"));

        authenticateAs(List.of(PERM));
        assertTrue(interceptor.preHandle(request, response, handler("list")));
        assertEquals(1.0d, count("allow"));
    }

    @Test
    @DisplayName("AUTHENTICATED：已登录放行；未登录 401")
    void authenticatedModeShouldRequireLogin() throws Exception {
        mockRequest("GET", "/auth/v1/me");

        BizException ex = assertThrows(BizException.class,
                () -> interceptor.preHandle(request, response, handler("me")));
        assertEquals(ErrorCode.UNAUTHORIZED.getCode(), ex.getCode());

        authenticateAs(List.of("common_user"));
        assertTrue(interceptor.preHandle(request, response, handler("me")));
    }

    @Test
    @DisplayName("WHITELIST：匿名放行（无注解接口 login）")
    void whitelistModeShouldAllowAnonymous() throws Exception {
        mockRequest("POST", "/auth/v1/login");
        assertTrue(interceptor.preHandle(request, response, handler("login")));
    }

    @Test
    @DisplayName("注解接口缺资源行：fail-closed 403 并记 missing 指标")
    void annotatedEndpointWithoutResourceShouldFailClosed() throws Exception {
        mockRequest("GET", "/auth/v1/unknown-annotated");
        authenticateAs(List.of(PERM));

        BizException ex = assertThrows(BizException.class,
                () -> interceptor.preHandle(request, response, handler("list")));
        assertEquals(ErrorCode.FORBIDDEN.getCode(), ex.getCode());
        assertEquals(1.0d, count("missing"));
    }

    @Test
    @DisplayName("资源绑定与注解不一致：fail-closed 403 并记 mismatch 指标")
    void mismatchShouldFailClosed() throws Exception {
        mockRequest("GET", "/auth/v1/mismatch");
        authenticateAs(List.of(PERM));

        BizException ex = assertThrows(BizException.class,
                () -> interceptor.preHandle(request, response, handler("list")));
        assertEquals(ErrorCode.FORBIDDEN.getCode(), ex.getCode());
        assertEquals(1.0d, count("mismatch"));
    }

    @Test
    @DisplayName("UNGOVERNED：fail-closed 403 并记 ungoverned 指标")
    void ungovernedShouldFailClosed() throws Exception {
        mockRequest("GET", "/auth/v1/ungoverned");

        BizException ex = assertThrows(BizException.class,
                () -> interceptor.preHandle(request, response, handler("health")));
        assertEquals(ErrorCode.FORBIDDEN.getCode(), ex.getCode());
        assertEquals(1.0d, count("ungoverned"));
    }

    @Test
    @DisplayName("无注解且无资源：放行（框架端点不误伤）")
    void unannotatedUnknownResourceShouldPass() throws Exception {
        mockRequest("GET", "/error");
        assertTrue(interceptor.preHandle(request, response, handler("health")));
    }

    @Test
    @DisplayName("开关关闭：走原有注解路径，不查快照")
    void disabledShouldUseLegacyAnnotationPath() throws Exception {
        drivenProperties.setEnabled(false);
        mockRequest("GET", "/permission/v1/page");
        authenticateAs(List.of(PERM));
        assertTrue(interceptor.preHandle(request, response, handler("list")));
    }

    @Test
    @DisplayName("开关关闭且无注解：原行为直接放行（快照未匹配也不影响）")
    void disabledShouldPassUnannotated() throws Exception {
        drivenProperties.setEnabled(false);
        when(request.getMethod()).thenReturn("GET");
        when(request.getRequestURI()).thenReturn("/whatever");
        assertTrue(interceptor.preHandle(request, response, handler("health")));
    }
}
