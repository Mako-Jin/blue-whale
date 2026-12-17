package com.bluewhale.auth.infrastructure.doc;

import com.bluewhale.auth.domain.aggregate.ResourceAggregate;
import com.bluewhale.auth.domain.repository.ResourceRepository;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.PathItem;
import io.swagger.v3.oas.models.Paths;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * 接口文档两态过滤单测：按 doc_mode + 部署环境 + 资源可见级别裁剪 {@code /v3/api-docs}。
 *
 * @author BlueWhale
 */
class ApiDocVisibilityCustomizerTest {

    private static final String SERVICE = "whale-service-auth";
    private static final String DOC_MODE_KEY = "doc_mode";

    private ResourceRepository resourceRepository;
    private MockEnvironment environment;
    private ApiDocVisibilityCustomizer customizer;

    @BeforeEach
    void setUp() {
        resourceRepository = mock(ResourceRepository.class);
        environment = new MockEnvironment();
        customizer = new ApiDocVisibilityCustomizer(resourceRepository, environment, SERVICE);
    }

    private static ResourceAggregate api(String method, String path, String accessMode, String visibility) {
        return ResourceAggregate.reconstitute(null, SERVICE + ":" + method + ":" + path,
                ResourceAggregate.TYPE_API, null, SERVICE, method, path, "测试资源",
                ResourceAggregate.SOURCE_MANIFEST, accessMode, visibility, 1,
                null, null, null, null,
                ResourceAggregate.ACCESS_PERMISSION.equals(accessMode) ? List.of("sys:test:list") : List.of());
    }

    private static PathItem pathItem(PathItem.HttpMethod... methods) {
        PathItem item = new PathItem();
        for (PathItem.HttpMethod method : methods) {
            item.operation(method, new Operation().operationId("op" + method.name()));
        }
        return item;
    }

    private static OpenAPI openApiWith(Paths paths) {
        OpenAPI openApi = new OpenAPI();
        openApi.setPaths(paths);
        return openApi;
    }

    private static Paths samplePaths() {
        Paths paths = new Paths();
        paths.addPathItem("/auth/v1/resource/mixed",
                pathItem(PathItem.HttpMethod.GET, PathItem.HttpMethod.DELETE));
        paths.addPathItem("/auth/v1/user-config",
                pathItem(PathItem.HttpMethod.GET));
        paths.addPathItem("/auth/v1/unknown",
                pathItem(PathItem.HttpMethod.POST));
        return paths;
    }

    @Test
    @DisplayName("EXTERNAL_ONLY：仅保留可见级别为 EXTERNAL 的启用资源，内部与未登记接口隐藏")
    void externalOnlyShouldKeepExternalResourcesOnly() {
        when(resourceRepository.findSetting(DOC_MODE_KEY))
                .thenReturn(Optional.of(ResourceAggregate.DOC_MODE_EXTERNAL_ONLY));
        when(resourceRepository.findEnabledByService(SERVICE)).thenReturn(List.of(
                api("GET", "/auth/v1/resource/mixed", ResourceAggregate.ACCESS_PERMISSION,
                        ResourceAggregate.VISIBILITY_EXTERNAL),
                api("DELETE", "/auth/v1/resource/mixed", ResourceAggregate.ACCESS_PERMISSION,
                        ResourceAggregate.VISIBILITY_INTERNAL),
                api("GET", "/auth/v1/user-config", ResourceAggregate.ACCESS_AUTHENTICATED,
                        ResourceAggregate.VISIBILITY_INTERNAL)));

        OpenAPI openApi = openApiWith(samplePaths());
        customizer.customise(openApi);

        Paths paths = openApi.getPaths();
        assertEquals(1, paths.size());
        PathItem mixed = paths.get("/auth/v1/resource/mixed");
        assertNotNull(mixed);
        assertNotNull(mixed.getGet());
        assertNull(mixed.getDelete());
        assertFalse(paths.containsKey("/auth/v1/user-config"));
        assertFalse(paths.containsKey("/auth/v1/unknown"));
    }

    @Test
    @DisplayName("ALL：不做裁剪，内部/未登记接口全部保留")
    void allModeShouldKeepEverything() {
        when(resourceRepository.findSetting(DOC_MODE_KEY))
                .thenReturn(Optional.of(ResourceAggregate.DOC_MODE_ALL));

        OpenAPI openApi = openApiWith(samplePaths());
        customizer.customise(openApi);

        assertEquals(3, openApi.getPaths().size());
        assertNotNull(openApi.getPaths().get("/auth/v1/unknown").getPost());
    }

    @Test
    @DisplayName("AUTO：非 prod 环境出全量，prod profile 出对外接口")
    void autoModeShouldResolveByEnvironment() {
        when(resourceRepository.findSetting(DOC_MODE_KEY))
                .thenReturn(Optional.of(ResourceAggregate.DOC_MODE_AUTO));
        when(resourceRepository.findEnabledByService(SERVICE)).thenReturn(List.of(
                api("GET", "/auth/v1/resource/mixed", ResourceAggregate.ACCESS_PERMISSION,
                        ResourceAggregate.VISIBILITY_EXTERNAL)));

        OpenAPI devApi = openApiWith(samplePaths());
        customizer.customise(devApi);
        assertEquals(3, devApi.getPaths().size());

        environment.setActiveProfiles("prod");
        OpenAPI prodApi = openApiWith(samplePaths());
        customizer.customise(prodApi);
        assertEquals(1, prodApi.getPaths().size());
        assertTrue(prodApi.getPaths().containsKey("/auth/v1/resource/mixed"));
    }

    @Test
    @DisplayName("AUTO：命中 whale.api-doc.external-only=true 时同样按 EXTERNAL_ONLY 裁剪")
    void autoModeShouldHonorExplicitProdSwitch() {
        when(resourceRepository.findSetting(DOC_MODE_KEY)).thenReturn(Optional.of(ResourceAggregate.DOC_MODE_AUTO));
        when(resourceRepository.findEnabledByService(SERVICE)).thenReturn(List.of());
        environment.setProperty("whale.api-doc.external-only", "true");

        OpenAPI openApi = openApiWith(samplePaths());
        customizer.customise(openApi);

        assertTrue(openApi.getPaths().isEmpty());
    }

    @Test
    @DisplayName("配置非法时回退 AUTO，不因脏数据阻断文档输出")
    void invalidSettingShouldFallbackToAuto() {
        when(resourceRepository.findSetting(DOC_MODE_KEY)).thenReturn(Optional.of("BOGUS"));

        OpenAPI openApi = openApiWith(samplePaths());
        customizer.customise(openApi);

        assertEquals(3, openApi.getPaths().size());
    }

    @Test
    @DisplayName("EXTERNAL_ONLY 下资源查询异常：fail-closed 清空文档")
    void repositoryFailureShouldFailClosed() {
        when(resourceRepository.findSetting(DOC_MODE_KEY))
                .thenReturn(Optional.of(ResourceAggregate.DOC_MODE_EXTERNAL_ONLY));
        when(resourceRepository.findEnabledByService(SERVICE)).thenThrow(new IllegalStateException("db down"));

        OpenAPI openApi = openApiWith(samplePaths());
        customizer.customise(openApi);

        assertTrue(openApi.getPaths().isEmpty());
    }

    @Test
    @DisplayName("版本占位归一化：v{version} 资源模板可匹配 v1 文档路径")
    void versionPlaceholderShouldMatchResolvedPath() {
        when(resourceRepository.findSetting(DOC_MODE_KEY))
                .thenReturn(Optional.of(ResourceAggregate.DOC_MODE_EXTERNAL_ONLY));
        when(resourceRepository.findEnabledByService(SERVICE)).thenReturn(List.of(
                api("GET", "/user/v{version}/page", ResourceAggregate.ACCESS_PERMISSION,
                        ResourceAggregate.VISIBILITY_EXTERNAL)));

        Paths paths = new Paths();
        paths.addPathItem("/user/v1/page", pathItem(PathItem.HttpMethod.GET));
        OpenAPI openApi = openApiWith(paths);
        customizer.customise(openApi);

        assertNotNull(openApi.getPaths().get("/user/v1/page"));
    }

    @Test
    @DisplayName("非 API 资源或已停用资源不进入对外文档")
    void nonApiOrDisabledResourcesShouldNotExposeEndpoints() {
        when(resourceRepository.findSetting(DOC_MODE_KEY))
                .thenReturn(Optional.of(ResourceAggregate.DOC_MODE_EXTERNAL_ONLY));
        ResourceAggregate dataObject = ResourceAggregate.reconstitute(null, SERVICE + ":DATA_OBJECT:user",
                ResourceAggregate.TYPE_DATA_OBJECT, null, SERVICE, null, null, "用户对象",
                ResourceAggregate.SOURCE_MANIFEST, ResourceAggregate.ACCESS_PERMISSION,
                ResourceAggregate.VISIBILITY_EXTERNAL, 1, null, null, null, null, List.of("sys:test:list"));
        ResourceAggregate disabled = ResourceAggregate.reconstitute(null,
                SERVICE + ":GET:/auth/v1/resource/mixed", ResourceAggregate.TYPE_API, null, SERVICE,
                "GET", "/auth/v1/resource/mixed", "停用接口", ResourceAggregate.SOURCE_MANIFEST,
                ResourceAggregate.ACCESS_PERMISSION, ResourceAggregate.VISIBILITY_EXTERNAL, 0,
                null, null, null, null, List.of("sys:test:list"));
        when(resourceRepository.findEnabledByService(SERVICE)).thenReturn(List.of(dataObject, disabled));

        OpenAPI openApi = openApiWith(samplePaths());
        customizer.customise(openApi);

        assertTrue(openApi.getPaths().isEmpty());
    }

    @Test
    @DisplayName("路径归一化：末尾斜杠与版本占位")
    void normalizePathShouldHandleSlashAndVersion() {
        assertEquals("/user/v1/page", ApiDocVisibilityCustomizer.normalizePath("/user/v{version}/page"));
        assertEquals("/user/v1/page", ApiDocVisibilityCustomizer.normalizePath("/user/v1/page/"));
        assertEquals("/", ApiDocVisibilityCustomizer.normalizePath("/"));
        assertEquals("", ApiDocVisibilityCustomizer.normalizePath(null));
    }
}
