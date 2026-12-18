package com.bluewhale.auth.application.service.impl;

import com.bluewhale.auth.application.model.vo.ApiDocSettingVO;
import com.bluewhale.auth.application.model.vo.OpenApiDocVO;
import com.bluewhale.auth.application.model.vo.OpenApiServiceVO;
import com.bluewhale.auth.application.port.OpenApiDocFetcher;
import com.bluewhale.auth.application.service.ResourceAppService;
import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import com.bluewhale.common.core.exception.BizException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * {@link OpenApiDocAppServiceImpl} 单元测试：服务列表、文档两态裁剪与未知服务拒绝。
 *
 * @author BlueWhale
 */
class OpenApiDocAppServiceImplTest {

    private final ResourceRepository resourceRepository = mock(ResourceRepository.class);
    private final ResourceAppService resourceAppService = mock(ResourceAppService.class);
    private final OpenApiDocFetcher fetcher = mock(OpenApiDocFetcher.class);

    private OpenApiDocAppServiceImpl service() {
        return new OpenApiDocAppServiceImpl(resourceRepository, resourceAppService, fetcher);
    }

    private static ResourceAggregate apiResource(Long id, String method, String path, String visibility) {
        return ResourceAggregate.reconstitute(id, "whale-service-auth:" + method + ":" + path,
                ResourceAggregate.TYPE_API, null, "whale-service-auth", method, path, "接口",
                ResourceAggregate.SOURCE_MANIFEST, ResourceAggregate.ACCESS_PERMISSION, visibility,
                ResourceAggregate.STATUS_ENABLED, null, null, null, null, List.of("sys:auth:resource:list"));
    }

    private static Map<String, Object> sampleDocument() {
        Map<String, Object> getOp = new LinkedHashMap<>();
        getOp.put("summary", "查询用户");
        Map<String, Object> postOp = new LinkedHashMap<>();
        postOp.put("summary", "创建用户");
        Map<String, Object> putOp = new LinkedHashMap<>();
        putOp.put("summary", "更新用户");
        Map<String, Object> usersPath = new LinkedHashMap<>();
        usersPath.put("get", getOp);
        usersPath.put("post", postOp);
        Map<String, Object> userPath = new LinkedHashMap<>();
        userPath.put("parameters", List.of(Map.of("name", "id", "in", "path")));
        userPath.put("put", putOp);
        Map<String, Object> paths = new LinkedHashMap<>();
        paths.put("/auth/v1/users", usersPath);
        paths.put("/auth/v1/users/{id}", userPath);
        Map<String, Object> document = new LinkedHashMap<>();
        document.put("openapi", "3.1.0");
        document.put("paths", paths);
        return document;
    }

    @Test
    @DisplayName("listServices：按服务名升序返回服务与启用 API 数量")
    void shouldListServices() {
        when(resourceRepository.countEnabledApiByService())
                .thenReturn(new java.util.TreeMap<>(Map.of("whale-service-file", 48L, "whale-ops-audit", 13L)));

        List<OpenApiServiceVO> services = service().listServices();

        assertEquals(2, services.size());
        assertEquals("whale-ops-audit", services.get(0).serviceName());
        assertEquals(13L, services.get(0).apiCount());
        assertEquals("whale-service-file", services.get(1).serviceName());
    }

    @Test
    @DisplayName("getDoc：ALL 模式原样返回文档")
    void shouldReturnFullDocumentInAllMode() {
        when(resourceRepository.countEnabledApiByService()).thenReturn(Map.of("whale-service-auth", 3L));
        when(resourceAppService.getDocSetting()).thenReturn(new ApiDocSettingVO("ALL", "ALL"));
        Map<String, Object> document = sampleDocument();
        when(fetcher.fetch("whale-service-auth")).thenReturn(document);

        OpenApiDocVO vo = service().getDoc("whale-service-auth");

        assertEquals("ALL", vo.effectiveMode());
        assertEquals(document, vo.document());
    }

    @Test
    @DisplayName("getDoc：EXTERNAL_ONLY 只保留启用的 EXTERNAL 接口，未命中路径整条移除")
    @SuppressWarnings("unchecked")
    void shouldFilterExternalOnly() {
        when(resourceRepository.countEnabledApiByService()).thenReturn(Map.of("whale-service-auth", 3L));
        when(resourceAppService.getDocSetting()).thenReturn(new ApiDocSettingVO("EXTERNAL_ONLY", "EXTERNAL_ONLY"));
        when(resourceRepository.findEnabledByService("whale-service-auth")).thenReturn(List.of(
                apiResource(1L, "GET", "/auth/v1/users", ResourceAggregate.VISIBILITY_EXTERNAL),
                apiResource(2L, "POST", "/auth/v1/users", ResourceAggregate.VISIBILITY_INTERNAL),
                apiResource(3L, "PUT", "/auth/v1/users/{id}", ResourceAggregate.VISIBILITY_INTERNAL)));
        Map<String, Object> document = sampleDocument();
        when(fetcher.fetch("whale-service-auth")).thenReturn(document);

        OpenApiDocVO vo = service().getDoc("whale-service-auth");

        assertEquals("EXTERNAL_ONLY", vo.effectiveMode());
        Map<String, Object> paths = (Map<String, Object>) vo.document().get("paths");
        assertEquals(1, paths.size());
        Map<String, Object> users = (Map<String, Object>) paths.get("/auth/v1/users");
        assertTrue(users.containsKey("get"));
        assertFalse(users.containsKey("post"));
        // 原始文档不被裁剪逻辑修改
        Map<String, Object> originalPaths = (Map<String, Object>) document.get("paths");
        assertEquals(2, originalPaths.size());
    }

    @Test
    @DisplayName("getDoc：版本占位 v{version} 资源可匹配展开后的 v1 文档路径")
    @SuppressWarnings("unchecked")
    void shouldMatchVersionPlaceholder() {
        when(resourceRepository.countEnabledApiByService()).thenReturn(Map.of("whale-service-auth", 1L));
        when(resourceAppService.getDocSetting()).thenReturn(new ApiDocSettingVO("EXTERNAL_ONLY", "EXTERNAL_ONLY"));
        when(resourceRepository.findEnabledByService("whale-service-auth")).thenReturn(List.of(
                apiResource(1L, "GET", "/auth/v{version}/users", ResourceAggregate.VISIBILITY_EXTERNAL)));
        Map<String, Object> doc = new LinkedHashMap<>();
        doc.put("paths", new LinkedHashMap<>(Map.of("/auth/v1/users", new LinkedHashMap<>(Map.of("get", Map.of())))));
        when(fetcher.fetch("whale-service-auth")).thenReturn(doc);

        OpenApiDocVO vo = service().getDoc("whale-service-auth");

        Map<String, Object> paths = (Map<String, Object>) vo.document().get("paths");
        assertEquals(1, paths.size());
        assertTrue(((Map<String, Object>) paths.get("/auth/v1/users")).containsKey("get"));
    }

    @Test
    @DisplayName("getDoc：服务名空白或未登记资源直接拒绝")
    void shouldRejectUnknownService() {
        assertThrows(BizException.class, () -> service().getDoc("  "));
        when(resourceRepository.countEnabledApiByService()).thenReturn(Map.of("whale-service-auth", 1L));
        assertThrows(BizException.class, () -> service().getDoc("whale-service-unknown"));
    }
}
