package com.bluewhale.common.web.config;

import com.bluewhale.common.i18n.CommonMessageResolver;
import com.bluewhale.common.i18n.LocaleContextFilter;
import com.bluewhale.common.i18n.WhaleLocaleResolver;
import com.bluewhale.common.web.elapsed.RestApiElapsedAspect;
import com.bluewhale.common.web.elapsed.RestApiElapsedProperties;
import com.bluewhale.common.web.filter.ResponseHeaderFilter;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.boot.webmvc.autoconfigure.WebMvcAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.core.Ordered;
import org.springframework.web.servlet.LocaleResolver;

/**
 * Web 公共能力自动配置：安全响应头过滤器、平台语言解析器与可选的接口耗时日志切面。
 *
 * <p>仅 Servlet Web 应用生效。接口耗时日志默认关闭，需显式配置
 * {@code whale.web.api.elapsed.enabled=true} 开启。</p>
 *
 * <p><b>为什么必须排在 {@code WebMvcAutoConfiguration} 之前</b>：Boot 自带的
 * {@code WebMvcAutoConfiguration.EnableWebMvcConfiguration#localeResolver()} 带
 * {@code @AutoConfigureOrder(Ordered.HIGHEST_PRECEDENCE + 10)}，其内部还会无条件注册一个名为
 * {@code localeResolver} 的 {@code AcceptHeaderLocaleResolver}（默认语言为 {@code null}，
 * 无 {@code Accept-Language} 时直接用容器默认语言，容器里通常是 {@code en_US}）。
 * 它的条件只是 {@code @ConditionalOnMissingBean(name = "localeResolver")}，因此只要它先被处理，
 * 本类的解析器就会被静默跳过——实测表现为 {@code X-Lang} 完全失效、无语言头返回英文。</p>
 *
 * @author BlueWhale
 */
@AutoConfiguration(before = WebMvcAutoConfiguration.class)
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@EnableConfigurationProperties(RestApiElapsedProperties.class)
public class WebAutoConfiguration {

    /**
     * 公共错误文案解析器：资源包随 starter 分发，未接入 i18n SDK 的服务也可按 Locale 解析
     *
     * @return 公共文案解析器
     */
    @Bean
    @ConditionalOnMissingBean
    public CommonMessageResolver commonMessageResolver() {
        return new CommonMessageResolver();
    }

    /**
     * 注册语言上下文过滤器：先于身份上下文过滤器执行，覆盖全部路径
     *
     * @return 过滤器注册信息
     */
    @Bean
    @ConditionalOnMissingBean(name = "localeContextFilterRegistration")
    public FilterRegistrationBean<LocaleContextFilter> localeContextFilterRegistration() {
        FilterRegistrationBean<LocaleContextFilter> registration =
                new FilterRegistrationBean<>(new LocaleContextFilter());
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE + 5);
        registration.addUrlPatterns("/*");
        registration.setName("localeContextFilterRegistration");
        return registration;
    }

    /**
     * 注册平台语言解析器：让 {@code DispatcherServlet} 与过滤器使用同一套语言口径。
     *
     * <p>缺了它，MVC 会用 {@code request.getLocale()}（容器默认语言）覆盖过滤器写入的
     * {@code LocaleContextHolder}，导致 {@code X-Lang} 在控制器/异常处理器里失效、
     * 无语言头时返回英文。业务服务一般不需要自己定义 {@code LocaleResolver}。</p>
     *
     * <p><b>bean 名必须是 {@code localeResolver}</b>：{@code FrameworkServlet} 是按这个名字
     * 取解析器的（{@code LOCALE_RESOLVER_BEAN_NAME}），改个方法名就静默不生效
     * ——只按类型注册过一版，实测无效。</p>
     *
     * @return 平台语言解析器
     */
    @Bean("localeResolver")
    @ConditionalOnMissingBean(LocaleResolver.class)
    public LocaleResolver localeResolver() {
        return new WhaleLocaleResolver();
    }

    /**
     * 注册安全响应头过滤器：覆盖全部路径
     *
     * @return 过滤器注册信息
     */
    @Bean
    @ConditionalOnMissingBean(name = "responseHeaderFilterRegistration")
    public FilterRegistrationBean<ResponseHeaderFilter> responseHeaderFilterRegistration() {
        FilterRegistrationBean<ResponseHeaderFilter> registration =
                new FilterRegistrationBean<>(new ResponseHeaderFilter());
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE + 20);
        registration.addUrlPatterns("/*");
        registration.setName("responseHeaderFilter");
        return registration;
    }

    /**
     * 注册接口耗时日志切面（仅当配置开启时）
     *
     * @param properties 耗时配置
     * @return 耗时切面
     */
    @Bean
    @ConditionalOnMissingBean
    @ConditionalOnProperty(prefix = RestApiElapsedProperties.PREFIX, name = "enabled", havingValue = "true")
    public RestApiElapsedAspect restApiElapsedAspect(RestApiElapsedProperties properties) {
        return new RestApiElapsedAspect(properties);
    }
}
