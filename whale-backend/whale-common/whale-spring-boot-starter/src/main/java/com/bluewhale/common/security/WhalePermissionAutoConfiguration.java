package com.bluewhale.common.security;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.security.resource.ResourceSnapshotHolder;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import tools.jackson.databind.ObjectMapper;

/**
 * 权限码头判定自动配置（AUTH-06 / B1 资源驱动）。
 *
 * <p>生效条件：Servlet Web 应用 + 类路径存在 {@link RequirePermission} 注解 +
 * {@code whale.permission.header.enabled=true}（默认 {@code false}）。<b>仅显式开启的服务</b>才注册
 * {@link RequirePermissionInterceptor}，避免在 whale-service-auth 内与本服务 {@code PermissionInterceptor}
 * 重复判定（本波 whale-audit 开启）。</p>
 *
 * <p>资源驱动判权（{@code whale.permission.resource-driven.enabled=true}，默认 {@code false}）开启时，
 * 额外装配 {@link ResourceSnapshotHolder}：启动后从 whale-service-auth 拉取本服务资源快照并按
 * {@code PathPattern} 判定；快照未加载成功时拦截器回落注解路径。</p>
 *
 * @author BlueWhale
 */
@AutoConfiguration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@ConditionalOnClass(RequirePermission.class)
@ConditionalOnProperty(prefix = "whale.permission.header", name = "enabled", havingValue = "true",
        matchIfMissing = false)
@EnableConfigurationProperties({PermissionHeaderProperties.class, ResourceDrivenProperties.class})
public class WhalePermissionAutoConfiguration {

    /** 权限码头拦截器 Bean 名 */
    private static final String INTERCEPTOR_BEAN_NAME = "requirePermissionInterceptor";
    /** WebMvcConfigurer Bean 名 */
    private static final String CONFIGURER_BEAN_NAME = "whalePermissionWebMvcConfigurer";
    /** 资源快照持有者 Bean 名 */
    private static final String SNAPSHOT_HOLDER_BEAN_NAME = "resourceSnapshotHolder";

    /**
     * 本地资源判权快照（仅资源驱动开关开启时装配）
     *
     * @param properties 资源驱动配置
     * @param environment 环境
     * @param broadcastProvider 广播订阅实现（可选，未引入 Redisson 时为空）
     * @param objectMapperProvider Jackson 序列化器（延迟解析）
     * @return 资源快照持有者
     */
    @Bean(name = SNAPSHOT_HOLDER_BEAN_NAME)
    @ConditionalOnMissingBean(name = SNAPSHOT_HOLDER_BEAN_NAME)
    @ConditionalOnProperty(prefix = "whale.permission.resource-driven", name = "enabled", havingValue = "true")
    public ResourceSnapshotHolder resourceSnapshotHolder(ResourceDrivenProperties properties, Environment environment,
                                                         ObjectProvider<SnapshotBroadcast> broadcastProvider,
                                                         ObjectProvider<ObjectMapper> objectMapperProvider) {
        return new ResourceSnapshotHolder(properties, environment, broadcastProvider.getIfAvailable(),
                objectMapperProvider);
    }

    /**
     * 权限码头判定拦截器
     *
     * @param properties 权限码头判定配置
     * @param resourceDrivenProperties 资源驱动配置
     * @param snapshotHolderProvider 本地资源快照（资源驱动关闭时为空）
     * @param meterRegistryProvider 指标注册表（可选）
     * @return 权限码头判定拦截器
     */
    @Bean(name = INTERCEPTOR_BEAN_NAME)
    @ConditionalOnMissingBean
    public RequirePermissionInterceptor requirePermissionInterceptor(PermissionHeaderProperties properties,
            ResourceDrivenProperties resourceDrivenProperties,
            ObjectProvider<ResourceSnapshotHolder> snapshotHolderProvider,
            ObjectProvider<MeterRegistry> meterRegistryProvider) {
        return new RequirePermissionInterceptor(properties, resourceDrivenProperties,
                snapshotHolderProvider.getIfAvailable(), meterRegistryProvider.getIfAvailable());
    }

    /**
     * 把权限码头判定拦截器注册到全部路径（{@code /**}）
     *
     * <p>Bean 名限定（而非按类型）的 {@code @ConditionalOnMissingBean}：避免应用自带
     * {@code WebMvcConfigurer} 时按类型命中而跳过本装配，导致受保护接口漏判（fail-open）。</p>
     *
     * @param requirePermissionInterceptor 权限码头判定拦截器
     * @return WebMvc 配置器
     */
    @Bean(name = CONFIGURER_BEAN_NAME)
    @ConditionalOnMissingBean(name = CONFIGURER_BEAN_NAME)
    public WebMvcConfigurer whalePermissionWebMvcConfigurer(RequirePermissionInterceptor requirePermissionInterceptor) {
        return new WebMvcConfigurer() {
            @Override
            public void addInterceptors(InterceptorRegistry registry) {
                registry.addInterceptor(requirePermissionInterceptor).addPathPatterns("/**");
            }
        };
    }
}
