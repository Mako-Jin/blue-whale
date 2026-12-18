package com.bluewhale.common.security.resource;

import com.bluewhale.common.security.ResourceDrivenProperties;
import com.bluewhale.common.security.WhalePermissionAutoConfiguration;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import tools.jackson.databind.ObjectMapper;

/**
 * 接口文档两态过滤自动配置（B1 试点服务）。
 *
 * <p>生效条件：classpath 存在 springdoc {@link OpenApiCustomizer}、权限拦截器已装配资源快照
 * （{@link ResourceSnapshotHolder}）、且 {@code whale.api-doc.filter.enabled=true}。
 * 未开启资源驱动的服务不受影响（仍由各服务既有行为决定）。</p>
 *
 * @author BlueWhale
 */
@AutoConfiguration(after = WhalePermissionAutoConfiguration.class)
@ConditionalOnClass(OpenApiCustomizer.class)
@ConditionalOnBean(ResourceSnapshotHolder.class)
@ConditionalOnProperty(prefix = "whale.api-doc.filter", name = "enabled", havingValue = "true")
public class ApiDocVisibilityAutoConfiguration {

    /**
     * 注册接口文档两态过滤器
     *
     * @param snapshotHolder 本地资源快照
     * @param properties 资源驱动配置（复用 auth 基址与超时）
     * @param environment 环境
     * @param objectMapper Jackson 序列化器
     * @param serviceName 本服务名
     * @return 文档两态过滤器
     */
    @Bean
    @ConditionalOnMissingBean
    public ApiDocVisibilityCustomizer apiDocVisibilityCustomizer(ResourceSnapshotHolder snapshotHolder,
                                                                 ResourceDrivenProperties properties,
                                                                 Environment environment, ObjectMapper objectMapper,
                                                                 @Value("${spring.application.name:}") String serviceName) {
        return new ApiDocVisibilityCustomizer(snapshotHolder, properties, environment, objectMapper, serviceName);
    }
}
