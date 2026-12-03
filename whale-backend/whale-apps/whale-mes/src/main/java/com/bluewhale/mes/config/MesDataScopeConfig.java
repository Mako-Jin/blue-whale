package com.bluewhale.mes.config;

import com.bluewhale.mes.common.scope.DataScopeResolver;
import com.bluewhale.mes.common.scope.MesDataScopeFilter;
import com.bluewhale.mes.common.scope.MesOrgScopeProvider;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;

/**
 * 数据范围过滤器注册。
 *
 * <p>顺序必须晚于租户上下文过滤器（{@code Ordered.HIGHEST_PRECEDENCE}）：
 * 解析数据范围要调 auth 内网，出站拦截器依赖 {@code TenantContext} 补 {@code X-Tenant-Id}，
 * 早于租户过滤器执行会退化成默认租户，跨租户用户拿到错部门。</p>
 *
 * @author BlueWhale
 */
@Configuration
@EnableConfigurationProperties(MesDataScopeProperties.class)
public class MesDataScopeConfig {

    /** 相对租户过滤器的偏移 */
    private static final int ORDER_AFTER_TENANT = Ordered.HIGHEST_PRECEDENCE + 20;

    /**
     * 注册数据范围过滤器。
     *
     * @param resolver 数据范围解析端口
     * @param orgScopeProvider 组织展开端口
     * @param properties 解析配置
     * @return 过滤器注册信息
     */
    @Bean
    public FilterRegistrationBean<MesDataScopeFilter> mesDataScopeFilterRegistration(
            DataScopeResolver resolver, MesOrgScopeProvider orgScopeProvider,
            MesDataScopeProperties properties) {
        FilterRegistrationBean<MesDataScopeFilter> registration =
                new FilterRegistrationBean<>(new MesDataScopeFilter(resolver, orgScopeProvider, properties));
        registration.setOrder(ORDER_AFTER_TENANT);
        registration.addUrlPatterns("/*");
        registration.setName("mesDataScopeFilter");
        return registration;
    }
}
