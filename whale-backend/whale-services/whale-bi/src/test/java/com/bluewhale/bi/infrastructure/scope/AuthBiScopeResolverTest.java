package com.bluewhale.bi.infrastructure.scope;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.scope.BiUserScope;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * auth 数据范围响应解析单测：状态码、串号与层级归一化。
 *
 * @author BlueWhale
 */
class AuthBiScopeResolverTest {

    /** 解析器（parse 不触网，discovery/client 传 null 即可） */
    private final AuthBiScopeResolver resolver =
            new AuthBiScopeResolver(null, new BiProperties(), null);

    @Test
    @DisplayName("成功响应解析部门、层级与用户")
    void shouldParseSuccessResponse() {
        Map<String, Object> response = Map.of(
                "code", 0,
                "data", Map.of(
                        "userId", 77,
                        "deptId", 3,
                        "deptIds", List.of(3, 4),
                        "scope", "DEPT_AND_CHILD"));

        Optional<BiUserScope> scope = resolver.parse(77L, response);

        assertTrue(scope.isPresent());
        assertEquals(BiUserScope.Level.DEPT_AND_CHILD, scope.get().getLevel());
        assertEquals(3L, scope.get().getDeptId());
        assertEquals(List.of(3L, 4L), List.copyOf(scope.get().getDeptIds()));
    }

    @Test
    @DisplayName("DEPT 层级只保留本人部门，不信任返回的子树")
    void shouldNarrowDeptLevel() {
        Map<String, Object> response = Map.of(
                "code", 0,
                "data", Map.of("userId", 77, "deptId", 3, "deptIds", List.of(3, 4), "scope", "DEPT"));

        BiUserScope scope = resolver.parse(77L, response).orElseThrow();

        assertEquals(BiUserScope.Level.DEPT, scope.getLevel());
        assertEquals(List.of(3L), List.copyOf(scope.getDeptIds()));
    }

    @Test
    @DisplayName("业务失败或响应串号一律按不可用处理")
    void shouldRejectFailedOrMismatchedResponse() {
        assertFalse(resolver.parse(77L, Map.of("code", 500, "message", "boom")).isPresent());
        assertFalse(resolver.parse(77L, Map.of("code", 0,
                "data", Map.of("userId", 88, "scope", "ALL"))).isPresent());
        assertFalse(resolver.parse(77L, Map.of("code", 0, "data", "oops")).isPresent());
        assertFalse(resolver.parse(77L, null).isPresent());
    }

    @Test
    @DisplayName("未知层级按本人处理，不放大权限")
    void shouldFallbackToSelfOnUnknownLevel() {
        Map<String, Object> response = Map.of(
                "code", 0,
                "data", Map.of("userId", 77, "scope", "CUSTOM"));

        BiUserScope scope = resolver.parse(77L, response).orElseThrow();

        assertEquals(BiUserScope.Level.SELF, scope.getLevel());
        assertTrue(scope.getDeptIds().isEmpty());
    }
}
