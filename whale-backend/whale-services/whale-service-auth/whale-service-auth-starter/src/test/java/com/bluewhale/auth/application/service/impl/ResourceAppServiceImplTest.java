package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.model.command.ResourceReportCommand;
import com.bluewhale.auth.application.model.command.UpdateApiDocSettingCommand;
import com.bluewhale.auth.application.model.command.WhitelistResourceCommand;
import com.bluewhale.auth.application.model.query.ResourcePageQuery;
import com.bluewhale.auth.application.model.vo.ApiDocSettingVO;
import com.bluewhale.auth.application.model.vo.ResourceReportVO;
import com.bluewhale.auth.application.model.vo.ResourceVO;
import com.bluewhale.auth.application.event.DomainEventPublisher;
import com.bluewhale.auth.domain.aggregate.GatewayWhitelistAggregate;
import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.repository.GatewayWhitelistRepository;
import com.bluewhale.auth.domain.repository.PermissionRepository;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ResourceAppServiceImpl} 单元测试：上报、白名单关联、文档两态与治理校验。
 *
 * @author BlueWhale
 */
class ResourceAppServiceImplTest {

    private final ResourceRepository resourceRepository = mock(ResourceRepository.class);
    private final PermissionRepository permissionRepository = mock(PermissionRepository.class);
    private final GatewayWhitelistRepository gatewayWhitelistRepository = mock(GatewayWhitelistRepository.class);
    private final MockEnvironment environment = new MockEnvironment();
    private final DomainEventPublisher domainEventPublisher = mock(DomainEventPublisher.class);

    private ResourceAppServiceImpl service() {
        return new ResourceAppServiceImpl(resourceRepository, permissionRepository, gatewayWhitelistRepository,
                environment, domainEventPublisher);
    }

    private static ResourceAggregate apiResource(Long id) {
        return ResourceAggregate.reconstitute(id, "whale-service-auth:GET:/auth/v1/users", ResourceAggregate.TYPE_API,
                null, "whale-service-auth", "GET", "/auth/v1/users", "查询用户", ResourceAggregate.SOURCE_MANIFEST,
                ResourceAggregate.ACCESS_UNGOVERNED, ResourceAggregate.VISIBILITY_INTERNAL, 1, null, null, null, null,
                List.of());
    }

    @Test
    @DisplayName("report：按资源键幂等上报并返回处理行数")
    void shouldReportResources() {
        when(resourceRepository.upsertReport(any(), any())).thenReturn(2);
        ResourceReportCommand command = new ResourceReportCommand("whale-service-auth", "i-1", "1.0.0", "sum",
                List.of(new ResourceReportCommand.ReportItem("k1", "API", null, "GET", "/a", "A"),
                        new ResourceReportCommand.ReportItem("k2", "API", null, "POST", "/b", "B")));

        ResourceReportVO result = service().report(command);

        assertEquals("whale-service-auth", result.serviceName());
        assertEquals(2, result.reported());
        verify(resourceRepository).upsertReport(any(), any());
    }

    @Test
    @DisplayName("whitelist：必填原因；路径模板 {var} 转为 Ant 通配并写入白名单表")
    void shouldWhitelistWithAntPattern() {
        ResourceAggregate resource = apiResource(1L);
        when(resourceRepository.findById(1L)).thenReturn(Optional.of(resource));
        when(resourceRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(gatewayWhitelistRepository.existsRule(any(), any(), any(), any(), any())).thenReturn(false);

        ResourceVO result = service().whitelist(1L, new WhitelistResourceCommand("登录回调免鉴权"));

        assertEquals(ResourceAggregate.ACCESS_WHITELIST, result.accessMode());
        verify(gatewayWhitelistRepository).save(any(GatewayWhitelistAggregate.class));
    }

    @Test
    @DisplayName("whitelist：原因为空直接拒绝")
    void shouldRejectWhitelistWithoutReason() {
        when(resourceRepository.findById(1L)).thenReturn(Optional.of(apiResource(1L)));
        assertThrows(BizException.class, () -> service().whitelist(1L, new WhitelistResourceCommand("  ")));
        verify(gatewayWhitelistRepository, never()).save(any());
    }

    @Test
    @DisplayName("getDocSetting：非 prod 环境 AUTO 生效 ALL，prod 环境 AUTO 生效 EXTERNAL_ONLY")
    void shouldResolveDocModeByEnvironment() {
        when(resourceRepository.findSetting("doc_mode")).thenReturn(Optional.of("AUTO"));

        ApiDocSettingVO dev = service().getDocSetting();
        assertEquals("ALL", dev.effectiveMode());

        environment.setActiveProfiles("prod");
        ApiDocSettingVO prod = service().getDocSetting();
        assertEquals("EXTERNAL_ONLY", prod.effectiveMode());
    }

    @Test
    @DisplayName("updateDocSetting：持久化配置并返回生效模式")
    void shouldUpdateDocSetting() {
        when(resourceRepository.findSetting("doc_mode")).thenReturn(Optional.of("EXTERNAL_ONLY"));
        ApiDocSettingVO vo = service().updateDocSetting(new UpdateApiDocSettingCommand("external_only"));
        assertEquals("EXTERNAL_ONLY", vo.docMode());
        assertEquals("EXTERNAL_ONLY", vo.effectiveMode());
        verify(resourceRepository).saveSetting(eq("doc_mode"), eq("EXTERNAL_ONLY"));
    }

    @Test
    @DisplayName("page：docView=true 且生效模式为 EXTERNAL_ONLY 时强制按 EXTERNAL 过滤")
    void shouldFilterExternalOnlyInDocView() {
        environment.setActiveProfiles("prod");
        when(resourceRepository.findSetting("doc_mode")).thenReturn(Optional.of("AUTO"));
        when(resourceRepository.page(anyLong(), anyLong(), any(), any(), any(), any(), any()))
                .thenReturn(new ResourceRepository.ResourcePage(List.of(), 0));
        service().page(new ResourcePageQuery(1, 10, null, "API", null, null, null, true));
        verify(resourceRepository).page(1, 10, null, "API", null, "EXTERNAL", null);
    }
}
