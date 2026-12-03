package com.bluewhale.mes.common.scope;

import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.mes.config.MesDataScopeProperties;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 数据范围过滤器测试。
 *
 * <p>覆盖四种入口：无身份不过滤、管理员角色直接全量、auth 解析失败降级空车间、
 * 正常解析写入请求属性。</p>
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class MesDataScopeFilterTest {

    @Mock
    private DataScopeResolver resolver;

    @Mock
    private MesOrgScopeProvider orgScopeProvider;

    @Test
    @DisplayName("无用户身份时不解析、不挂范围")
    void noUserIdShouldSkipResolution() throws Exception {
        MesDataScopeFilter filter = filter(new MesDataScopeProperties());
        MockHttpServletRequest request = new MockHttpServletRequest();

        filter.doFilterInternal(request, new MockHttpServletResponse(), new MockFilterChain());

        assertNull(request.getAttribute(MesScopeHolder.ATTRIBUTE));
        verify(resolver, never()).resolve(any());
    }

    @Test
    @DisplayName("mes_manager 直接全量，不依赖 auth 是否可用")
    void managerRoleShouldBypassAuth() throws Exception {
        MesDataScopeFilter filter = filter(new MesDataScopeProperties());
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(WebHeaders.USER_ID, "9");
        request.addHeader(WebHeaders.USER_ROLES, "mes_manager");
        when(orgScopeProvider.resolve(any(MesDataScope.class))).thenReturn(MesVisibleOrg.all());

        filter.doFilterInternal(request, new MockHttpServletResponse(), new MockFilterChain());

        MesVisibleOrg org = (MesVisibleOrg) request.getAttribute(MesScopeHolder.ATTRIBUTE);
        assertTrue(org.isAll());
        verify(resolver, never()).resolve(any());
    }

    @Test
    @DisplayName("auth 解析失败时按空车间收口")
    void resolutionFailureShouldFailClosed() throws Exception {
        MesDataScopeFilter filter = filter(new MesDataScopeProperties());
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(WebHeaders.USER_ID, "9");
        when(resolver.resolve(9L)).thenReturn(Optional.empty());
        when(orgScopeProvider.resolve(any(MesDataScope.class))).thenReturn(MesVisibleOrg.none());

        filter.doFilterInternal(request, new MockHttpServletResponse(), new MockFilterChain());

        MesVisibleOrg org = (MesVisibleOrg) request.getAttribute(MesScopeHolder.ATTRIBUTE);
        assertFalse(org.isAll());
        assertTrue(org.getWorkCenterIds().isEmpty());
    }

    @Test
    @DisplayName("正常解析时把展开结果挂到请求属性")
    void resolvedScopeShouldBeAttached() throws Exception {
        MesDataScopeFilter filter = filter(new MesDataScopeProperties());
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(WebHeaders.USER_ID, "9");
        MesDataScope scope = MesDataScope.of(9L, 100L, List.of(101L), MesDataScope.Level.DEPT_AND_CHILD);
        when(resolver.resolve(9L)).thenReturn(Optional.of(scope));
        when(orgScopeProvider.resolve(scope)).thenReturn(MesVisibleOrg.of(List.of(1L), List.of(2L),
                List.of(3L), List.of(4L)));

        filter.doFilterInternal(request, new MockHttpServletResponse(), new MockFilterChain());

        MesVisibleOrg org = (MesVisibleOrg) request.getAttribute(MesScopeHolder.ATTRIBUTE);
        assertFalse(org.isAll());
        assertTrue(org.getWorkCenterIds().contains(3L));
    }

    @Test
    @DisplayName("关闭开关后不解析、不挂范围（应急回退）")
    void disabledSwitchShouldSkip() throws Exception {
        MesDataScopeProperties properties = new MesDataScopeProperties();
        properties.setEnabled(false);
        MesDataScopeFilter filter = filter(properties);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader(WebHeaders.USER_ID, "9");

        filter.doFilterInternal(request, new MockHttpServletResponse(), new MockFilterChain());

        assertNull(request.getAttribute(MesScopeHolder.ATTRIBUTE));
        verify(resolver, never()).resolve(any());
    }

    /**
     * 构造被测过滤器。
     *
     * @param properties 配置
     * @return 过滤器
     */
    private MesDataScopeFilter filter(MesDataScopeProperties properties) {
        return new MesDataScopeFilter(resolver, orgScopeProvider, properties);
    }
}
