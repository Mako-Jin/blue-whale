package com.bluewhale.crm.interfaces.support;

import com.bluewhale.crm.common.CrmActor;
import com.bluewhale.crm.common.CrmDataScope;
import com.bluewhale.crm.common.DataScopeResolver;
import com.bluewhale.crm.config.CrmDataScopeProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link CrmDataScopeFilter} 单元测试：解析结果如何进入操作人上下文。
 *
 * <p>这里验证的是「装配链」而不是解析本身：过滤器挂属性、{@link CrmActorContext} 取属性、
 * 操作人据此判定。任何一环断了都会表现为「配了数据范围但没生效」，且很难从接口层看出来。</p>
 *
 * @author BlueWhale
 */
@DisplayName("CrmDataScopeFilter 数据范围装配")
class CrmDataScopeFilterTest {

    /** 数据范围解析端口 */
    private DataScopeResolver resolver;

    /** 解析配置 */
    private CrmDataScopeProperties properties;

    /** 被测过滤器 */
    private CrmDataScopeFilter filter;

    @BeforeEach
    void setUp() {
        resolver = mock(DataScopeResolver.class);
        properties = new CrmDataScopeProperties();
        filter = new CrmDataScopeFilter(resolver, properties);
    }

    @Test
    @DisplayName("解析成功时部门范围进入操作人，越权数据不可见")
    void deptScopeReachesActor() throws Exception {
        when(resolver.resolve(7L)).thenReturn(Optional.of(
                CrmDataScope.of(7L, 10L, List.of(10L, 11L), CrmDataScope.Level.DEPT_AND_CHILD)));

        MockHttpServletRequest request = requestWithUser("7");
        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());
        CrmActor actor = CrmActorContext.from(request);

        assertFalse(actor.allDataScope());
        assertTrue(actor.canAccess(8L, 11L));
        assertFalse(actor.canAccess(8L, 99L));
    }

    @Test
    @DisplayName("解析失败降级为本人范围，请求仍放行")
    void unresolvedFallsBackToSelf() throws Exception {
        when(resolver.resolve(7L)).thenReturn(Optional.empty());

        MockHttpServletRequest request = requestWithUser("7");
        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());
        CrmActor actor = CrmActorContext.from(request);

        assertEquals(CrmDataScope.Level.SELF, actor.getDataScope().getLevel());
        assertFalse(actor.canAccess(8L, 10L));
        assertTrue(actor.canAccess(7L, 10L));
    }

    @Test
    @DisplayName("开关关闭时不解析，操作人保持未解析状态")
    void disabledSkipsResolution() throws Exception {
        properties.setEnabled(false);

        MockHttpServletRequest request = requestWithUser("7");
        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());

        verify(resolver, never()).resolve(any());
        assertNull(CrmActorContext.from(request).getDataScope());
    }

    @Test
    @DisplayName("缺少可信用户头时不解析")
    void missingUserHeaderSkipsResolution() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/crm/customers");

        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());

        verify(resolver, never()).resolve(any());
        assertNull(CrmActorContext.from(request).getDataScope());
    }

    /**
     * 构造带可信用户头的请求。
     *
     * @param userId 用户 ID
     * @return 请求
     */
    private MockHttpServletRequest requestWithUser(String userId) {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/crm/customers");
        request.addHeader("X-User-Id", userId);
        request.addHeader("X-User-Roles", "crm_sales");
        return request;
    }
}
