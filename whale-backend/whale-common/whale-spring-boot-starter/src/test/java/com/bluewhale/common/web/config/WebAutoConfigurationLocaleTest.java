package com.bluewhale.common.web.config;

import com.bluewhale.common.i18n.WhaleLocaleResolver;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.WebApplicationContextRunner;
import org.springframework.boot.webmvc.autoconfigure.WebMvcAutoConfiguration;
import org.springframework.web.servlet.LocaleResolver;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;

/**
 * Web 自动配置的语言解析器装配测试。
 *
 * <p>这是针对一个真实故障的回归门禁：Boot 的 {@code WebMvcAutoConfiguration} 带
 * {@code @AutoConfigureOrder(HIGHEST_PRECEDENCE + 10)}，其内部会注册一个名为 {@code localeResolver}
 * 的 {@code AcceptHeaderLocaleResolver}。若本模块的顺序声明丢失（或 bean 名改了），
 * 平台解析器会被静默跳过，症状是「{@code X-Lang} 失效 + 无语言头返回英文」——
 * 只测 {@code WhaleLocaleResolver} 本身查不出这种问题，必须把两个自动配置放在同一个上下文里比。</p>
 */
class WebAutoConfigurationLocaleTest {

    private final WebApplicationContextRunner runner = new WebApplicationContextRunner()
            .withConfiguration(AutoConfigurations.of(WebAutoConfiguration.class, WebMvcAutoConfiguration.class));

    @Test
    @DisplayName("localeResolver 装配为平台解析器，而非 Boot 默认的 AcceptHeaderLocaleResolver")
    void shouldRegisterWhaleLocaleResolverUnderMvcBeanName() {
        runner.run(context -> assertInstanceOf(WhaleLocaleResolver.class, context.getBean("localeResolver")));
    }

    @Test
    @DisplayName("按类型取 LocaleResolver 也只有一个，且是平台实现")
    void shouldExposeSingleLocaleResolver() {
        runner.run(context -> {
            assertInstanceOf(WhaleLocaleResolver.class, context.getBean(LocaleResolver.class));
            assertEquals(1, context.getBeansOfType(LocaleResolver.class).size());
        });
    }
}
