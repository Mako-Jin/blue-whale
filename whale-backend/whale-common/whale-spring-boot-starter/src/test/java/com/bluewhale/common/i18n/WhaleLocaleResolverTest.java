package com.bluewhale.common.i18n;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.util.Locale;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * 平台语言解析器测试。
 *
 * <p>覆盖「默认中文」这一条最容易回归的分支：容器默认语言通常是 {@code en_US}，
 * 解析器必须无视它，避免无语言头的请求返回英文文案。</p>
 */
class WhaleLocaleResolverTest {

    private final WhaleLocaleResolver resolver = new WhaleLocaleResolver();

    @Test
    @DisplayName("X-Lang 优先于 Accept-Language")
    void shouldPreferExplicitLang() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("X-Lang", "en-US");
        request.addHeader("Accept-Language", "zh-CN");

        assertEquals(Locale.US, resolver.resolveLocale(request));
    }

    @Test
    @DisplayName("无语言头时回落简体中文，而非容器默认语言")
    void shouldDefaultToSimplifiedChinese() {
        // Servlet 容器默认语言由环境决定（容器里常见为 en_US）：用覆写 getLocale 模拟，
        // 不能用 addPreferredLocale——它同时写入 Accept-Language 头，会变成「显式指定英文」
        MockHttpServletRequest request = new MockHttpServletRequest() {
            @Override
            public Locale getLocale() {
                return Locale.US;
            }
        };

        assertEquals(Locale.SIMPLIFIED_CHINESE, resolver.resolveLocale(request));
    }

    @Test
    @DisplayName("仅 Accept-Language 时按标准协商解析（含权重）")
    void shouldResolveAcceptLanguageWithQuality() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Accept-Language", "zh-CN;q=0.3, en-GB;q=0.8");

        assertEquals(Locale.US, resolver.resolveLocale(request));
    }

    @Test
    @DisplayName("不受支持的语言回落简体中文")
    void shouldFallbackForUnsupportedLanguage() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("X-Lang", "ja-JP");

        assertEquals(Locale.SIMPLIFIED_CHINESE, resolver.resolveLocale(request));
    }
}
