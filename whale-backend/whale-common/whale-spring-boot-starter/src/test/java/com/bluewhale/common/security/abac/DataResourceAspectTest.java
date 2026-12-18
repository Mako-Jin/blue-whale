package com.bluewhale.common.security.abac;

import com.bluewhale.auth.sdk.annotation.DataResource;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.web.WebHeaders;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.reflect.MethodSignature;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.lang.reflect.Method;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link DataResourceAspect} 单测：非 HTTP 上下文放行、放行、拒绝、资源键归一化与主体头解析。
 *
 * @author BlueWhale
 */
class DataResourceAspectTest {

    private final AbacDecider decider = mock(AbacDecider.class);

    private final DataResourceAspect aspect = new DataResourceAspect(decider);

    /** 测试用服务方法（标 READ） */
    @DataResource(key = "data:crm:customer", action = DataResource.READ)
    public String readCustomer() {
        return "ok";
    }

    /** 测试用服务方法（简写资源键 + UPDATE 动作） */
    @DataResource(key = "crm:customer", action = DataResource.UPDATE)
    public String updateCustomer() {
        return "ok";
    }

    @AfterEach
    void clearRequestContext() {
        RequestContextHolder.resetRequestAttributes();
    }

    private ProceedingJoinPoint joinPoint(String methodName, Object result) throws Throwable {
        Method method = DataResourceAspectTest.class.getMethod(methodName);
        MethodSignature signature = mock(MethodSignature.class);
        when(signature.getMethod()).thenReturn(method);
        ProceedingJoinPoint joinPoint = mock(ProceedingJoinPoint.class);
        when(joinPoint.getSignature()).thenReturn(signature);
        when(joinPoint.proceed()).thenReturn(result);
        return joinPoint;
    }

    private void bindRequest(String userId, String roles, String deptId) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        if (userId != null) {
            request.addHeader(WebHeaders.USER_ID, userId);
        }
        if (roles != null) {
            request.addHeader(WebHeaders.USER_ROLES, roles);
        }
        if (deptId != null) {
            request.addHeader("X-User-Dept-Id", deptId);
        }
        request.addHeader(WebHeaders.TENANT_ID, "1");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }

    @Test
    @DisplayName("非 HTTP 上下文直接放行且不调用判定器")
    void shouldProceedWithoutHttpContext() throws Throwable {
        ProceedingJoinPoint joinPoint = joinPoint("readCustomer", "ok");

        Object result = aspect.around(joinPoint);

        assertThat(result).isEqualTo("ok");
        verify(joinPoint).proceed();
        verify(decider, never()).decide(anyString(), anyString(), any());
    }

    @Test
    @DisplayName("命中 ALLOW：按请求头主体判定后执行目标方法")
    void shouldProceedWhenAllowed() throws Throwable {
        bindRequest("1001", "tenant_admin,crm_admin", "10");
        when(decider.decide(anyString(), anyString(), any()))
                .thenReturn(new AbacDecider.Decision(true, "allow", "p1"));
        ProceedingJoinPoint joinPoint = joinPoint("readCustomer", "ok");

        Object result = aspect.around(joinPoint);

        assertThat(result).isEqualTo("ok");
        verify(decider).decide("data:crm:customer", "READ",
                new AbacUserContext("1001", java.util.Set.of("tenant_admin", "crm_admin"), "10", "1"));
        verify(joinPoint).proceed();
    }

    @Test
    @DisplayName("判定拒绝：抛 403 业务异常且不执行目标方法")
    void shouldThrowForbiddenWhenDenied() throws Throwable {
        bindRequest("1002", "crm_sales", null);
        when(decider.decide(anyString(), anyString(), any()))
                .thenReturn(new AbacDecider.Decision(false, "deny", "p2"));
        ProceedingJoinPoint joinPoint = joinPoint("readCustomer", "ok");

        assertThatThrownBy(() -> aspect.around(joinPoint))
                .isInstanceOf(BizException.class)
                .satisfies(exception -> assertThat(((BizException) exception).getCode())
                        .isEqualTo(ErrorCode.FORBIDDEN.getCode()));
        verify(joinPoint, never()).proceed();
    }

    @Test
    @DisplayName("简写资源键补 data: 前缀，动作取注解 action")
    void shouldNormalizeShorthandKeyAndUseAction() throws Throwable {
        bindRequest("1001", "crm_admin", null);
        when(decider.decide(anyString(), anyString(), any()))
                .thenReturn(new AbacDecider.Decision(true, "allow", "p3"));
        ProceedingJoinPoint joinPoint = joinPoint("updateCustomer", "ok");

        assertThat(aspect.around(joinPoint)).isEqualTo("ok");
        verify(decider).decide("data:crm:customer", "UPDATE",
                new AbacUserContext("1001", java.util.Set.of("crm_admin"), null, "1"));
    }
}
