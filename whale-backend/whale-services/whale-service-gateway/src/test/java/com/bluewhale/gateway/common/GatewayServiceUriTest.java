package com.bluewhale.gateway.common;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/**
 * {@link GatewayServiceUri} 单元测试：{@code lb://} 遗留写法改写与其余地址原样保留。
 *
 * <p>回归背景：Spring Cloud 2025.x 下 {@code lb://} 已不被 {@code WebClient} 解析，内部调用会抛
 * {@code Invalid scheme [lb]}，而拉取失败按「保留上一份快照」降级，导致远程白名单/黑名单、
 * 路由覆盖层与权限码回落全部静默失效（2026-11-28 真机取证：默认配置下网关加固冒烟 11 项白名单误拦 401）。</p>
 *
 * @author BlueWhale
 */
class GatewayServiceUriTest {

    @Test
    @DisplayName("normalize：lb:// 改写为 http://")
    void shouldRewriteLegacyScheme() {
        assertEquals("http://whale-service-auth/auth/v1/me",
                GatewayServiceUri.normalize("lb://whale-service-auth/auth/v1/me"));
    }

    @Test
    @DisplayName("normalize：大小写与首尾空白兼容")
    void shouldRewriteCaseInsensitivelyAndTrim() {
        assertEquals("http://whale-service-auth/oauth2/jwks",
                GatewayServiceUri.normalize("  LB://whale-service-auth/oauth2/jwks  "));
    }

    @Test
    @DisplayName("normalize：已是 http/https 的地址原样返回")
    void shouldKeepExplicitScheme() {
        assertEquals("http://127.0.0.1:8081/auth/v1/me",
                GatewayServiceUri.normalize("http://127.0.0.1:8081/auth/v1/me"));
        assertEquals("https://auth.example.com/auth/v1/me",
                GatewayServiceUri.normalize("https://auth.example.com/auth/v1/me"));
    }

    @Test
    @DisplayName("normalize：null 原样返回")
    void shouldKeepNull() {
        assertNull(GatewayServiceUri.normalize(null));
    }
}
