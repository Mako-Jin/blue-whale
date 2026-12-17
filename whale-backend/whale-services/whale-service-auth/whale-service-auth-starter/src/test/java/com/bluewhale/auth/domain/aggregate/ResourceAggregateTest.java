package com.bluewhale.auth.domain.aggregate;

import com.bluewhale.common.domain.exception.DomainException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link ResourceAggregate} 单元测试：不变量、权限绑定与治理状态转换、文档模式校验。
 *
 * @author BlueWhale
 */
class ResourceAggregateTest {

    private static ResourceAggregate apiResource() {
        return ResourceAggregate.create("whale-service-auth:GET:/auth/v1/users", ResourceAggregate.TYPE_API, null,
                "whale-service-auth", "GET", "/auth/v1/users", "查询用户", ResourceAggregate.SOURCE_MANIFEST,
                ResourceAggregate.ACCESS_UNGOVERNED, ResourceAggregate.VISIBILITY_INTERNAL, List.of());
    }

    @Test
    @DisplayName("create：API 资源缺少 method/path 时抛领域异常")
    void shouldRejectApiWithoutPathOrMethod() {
        assertThrows(DomainException.class, () -> ResourceAggregate.create("k", "API", null, "svc", "GET", " ",
                "查询", "MANIFEST", "UNGOVERNED", "INTERNAL", List.of()));
    }

    @Test
    @DisplayName("create：非 API 资源不允许携带 method/path")
    void shouldRejectNonApiWithHttpFields() {
        assertThrows(DomainException.class, () -> ResourceAggregate.create("data:crm:customer", "DATA_OBJECT", null,
                "whale-crm", "GET", "/x", "客户", "MANIFEST", "UNGOVERNED", "INTERNAL", List.of()));
    }

    @Test
    @DisplayName("bindPermissions：非空集合置 PERMISSION 并去重排序；清空回落 UNGOVERNED")
    void shouldBindAndClearPermissions() {
        ResourceAggregate resource = apiResource();
        resource.bindPermissions(List.of("sys:b", "sys:a", "sys:a", " "));
        assertEquals(ResourceAggregate.ACCESS_PERMISSION, resource.getAccessMode());
        assertEquals(List.of("sys:a", "sys:b"), resource.getPermCodes());

        resource.bindPermissions(List.of());
        assertEquals(ResourceAggregate.ACCESS_UNGOVERNED, resource.getAccessMode());
        assertTrue(resource.getPermCodes().isEmpty());
    }

    @Test
    @DisplayName("changeAccessMode：无绑定权限时不允许置为 PERMISSION；WHITELIST 可置并能被清空绑定保留")
    void shouldGuardPermissionModeWithoutCodes() {
        ResourceAggregate resource = apiResource();
        assertThrows(DomainException.class, () -> resource.changeAccessMode(ResourceAggregate.ACCESS_PERMISSION));

        resource.changeAccessMode(ResourceAggregate.ACCESS_WHITELIST);
        assertEquals(ResourceAggregate.ACCESS_WHITELIST, resource.getAccessMode());
        resource.bindPermissions(List.of());
        assertEquals(ResourceAggregate.ACCESS_WHITELIST, resource.getAccessMode());
    }

    @Test
    @DisplayName("AUTHENTICATED：仅需登录模式可设置，清空绑定不会把它降级为 UNGOVERNED")
    void shouldAllowAuthenticatedMode() {
        ResourceAggregate resource = apiResource();
        resource.changeAccessMode(ResourceAggregate.ACCESS_AUTHENTICATED);
        assertEquals(ResourceAggregate.ACCESS_AUTHENTICATED, resource.getAccessMode());
        resource.bindPermissions(List.of());
        assertEquals(ResourceAggregate.ACCESS_AUTHENTICATED, resource.getAccessMode());
    }

    @Test
    @DisplayName("changeVisibility：仅允许 INTERNAL / EXTERNAL")
    void shouldValidateVisibility() {
        ResourceAggregate resource = apiResource();
        resource.changeVisibility(ResourceAggregate.VISIBILITY_EXTERNAL);
        assertEquals(ResourceAggregate.VISIBILITY_EXTERNAL, resource.getVisibility());
        assertThrows(DomainException.class, () -> resource.changeVisibility("PUBLIC"));
    }

    @Test
    @DisplayName("requireValidDocMode：归一化大小写并拒绝非法取值")
    void shouldNormalizeDocMode() {
        assertEquals(ResourceAggregate.DOC_MODE_ALL, ResourceAggregate.requireValidDocMode(" all "));
        assertThrows(DomainException.class, () -> ResourceAggregate.requireValidDocMode("PROD"));
    }
}
