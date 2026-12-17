package com.bluewhale.common.security.resource;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

/**
 * 接口资源启动上报自动配置。
 *
 * <p>仅在 Servlet Web 应用且 {@code whale.resource.report.enabled=true} 时装配（默认关闭，按服务灰度开启）。
 * 装配后由 {@link ResourceReporter} 在启动完成后异步上报一次接口资源清单；auth 不可用时只记 WARN，
 * 不影响服务启动与业务。</p>
 *
 * @author BlueWhale
 */
@AutoConfiguration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@ConditionalOnClass({RequestMappingHandlerMapping.class, RestClient.class})
@ConditionalOnProperty(prefix = "whale.resource.report", name = "enabled", havingValue = "true")
@EnableConfigurationProperties(ResourceReporterProperties.class)
public class ResourceReporterAutoConfiguration {

    /**
     * 接口资源清单采集器
     *
     * @param applicationContext Spring 上下文
     * @param environment 环境
     * @return 清单采集器
     */
    @Bean
    @ConditionalOnMissingBean
    public ResourceInventoryCollector resourceInventoryCollector(ApplicationContext applicationContext,
                                                                 Environment environment) {
        return new ResourceInventoryCollector(applicationContext, environment);
    }

    /**
     * 接口资源启动上报器
     *
     * @param properties 上报配置
     * @param collector 清单采集器
     * @param environment 环境
     * @param objectMapper Jackson 序列化器
     * @return 上报器
     */
    @Bean
    @ConditionalOnMissingBean
    public ResourceReporter resourceReporter(ResourceReporterProperties properties,
                                             ResourceInventoryCollector collector,
                                             Environment environment,
                                             ObjectMapper objectMapper) {
        return new ResourceReporter(properties, collector, environment, objectMapper);
    }
}
