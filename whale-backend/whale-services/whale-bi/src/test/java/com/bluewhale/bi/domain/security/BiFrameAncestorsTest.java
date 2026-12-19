package com.bluewhale.bi.domain.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * 嵌入页 frame-ancestors 策略单测。
 *
 * @author BlueWhale
 */
class BiFrameAncestorsTest {

    @Test
    @DisplayName("空白名单只允许同源宿主")
    void shouldAllowSelfWhenWhitelistBlank() {
        assertEquals("'self'", BiFrameAncestors.policyOf(null));
        assertEquals("'self'", BiFrameAncestors.policyOf("   "));
    }

    @Test
    @DisplayName("普通域名同时放行 http/https 与任意端口，并去重")
    void shouldConvertDomainsToWildcardSchemeSources() {
        assertEquals("'self' http://127.0.0.1:* https://127.0.0.1:* "
                        + "http://localhost:* https://localhost:*",
                BiFrameAncestors.policyOf(" 127.0.0.1, localhost ,127.0.0.1 "));
    }

    @Test
    @DisplayName("通配域名保留通配前缀")
    void shouldKeepWildcardPrefix() {
        assertEquals("'self' http://*.example.com:* https://*.example.com:*",
                BiFrameAncestors.policyOf("*.Example.com"));
    }

    @Test
    @DisplayName("非法条目被丢弃，避免响应头注入或非法 CSP 语法")
    void shouldDropInvalidEntries() {
        assertEquals("'self' http://ok.example:* https://ok.example:*",
                BiFrameAncestors.policyOf("bad domain;script, ok.example, https://evil.example, *.bad..x"));
    }
}
