package com.bluewhale.common.security.abac;

import com.bluewhale.auth.sdk.annotation.DataResource;
import com.bluewhale.common.security.SnapshotBroadcast;
import io.micrometer.core.instrument.MeterRegistry;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import tools.jackson.databind.ObjectMapper;

/**
 * 数据策略（ABAC-M1 对象级 / M2 字段级）自动配置。
 *
 * <p>仅在 Servlet Web 应用且 {@code whale.abac.enabled=true}（默认 {@code false}）时装配：
 * {@link AbacSnapshotHolder}（启动加载 + 定时/广播刷新 auth 下发的策略快照）、
 * {@link AbacDecider}（DENY 优先、默认拒绝的对象级判定；敏感字段默认脱敏的字段级判定）、
 * {@link DataResourceAspect}（拦截 {@link DataResource} 标注的服务方法）与
 * {@link AbacFieldMaskingModule}（注册到 Spring MVC 的 JsonMapper，按 {@code @DataField} 做序列化脱敏）。</p>
 *
 * @author BlueWhale
 */
@AutoConfiguration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
@ConditionalOnClass({DataResource.class, Aspect.class})
@ConditionalOnProperty(prefix = "whale.abac", name = "enabled", havingValue = "true")
@EnableConfigurationProperties(AbacProperties.class)
public class AbacAutoConfiguration {

    /** 策略快照持有者 Bean 名 */
    private static final String SNAPSHOT_HOLDER_BEAN_NAME = "abacSnapshotHolder";
    /** 判定器 Bean 名 */
    private static final String DECIDER_BEAN_NAME = "abacDecider";
    /** 切面 Bean 名 */
    private static final String ASPECT_BEAN_NAME = "dataResourceAspect";
    /** 字段脱敏 Jackson 定制器 Bean 名 */
    private static final String FIELD_CUSTOMIZER_BEAN_NAME = "abacFieldMaskingCustomizer";
    /** 行过滤 MyBatis 拦截器 Bean 名 */
    private static final String ROW_INTERCEPTOR_BEAN_NAME = "abacRowInterceptor";

    /**
     * 本地数据策略快照
     *
     * @param properties 数据策略配置
     * @param environment 环境
     * @param broadcastProvider 广播订阅实现（可选，未引入 Redisson 时为空）
     * @param objectMapperProvider Jackson 序列化器（延迟解析，避免与 JsonMapper 定制器循环依赖）
     * @return 策略快照持有者
     */
    @Bean(name = SNAPSHOT_HOLDER_BEAN_NAME)
    @ConditionalOnMissingBean(name = SNAPSHOT_HOLDER_BEAN_NAME)
    public AbacSnapshotHolder abacSnapshotHolder(AbacProperties properties, Environment environment,
                                                 ObjectProvider<SnapshotBroadcast> broadcastProvider,
                                                 ObjectProvider<ObjectMapper> objectMapperProvider) {
        return new AbacSnapshotHolder(properties, environment, broadcastProvider.getIfAvailable(),
                objectMapperProvider);
    }

    /**
     * 数据策略判定器
     *
     * @param snapshotHolder 策略快照持有者
     * @param meterRegistryProvider 指标注册表（可选）
     * @return 判定器
     */
    @Bean(name = DECIDER_BEAN_NAME)
    @ConditionalOnMissingBean(name = DECIDER_BEAN_NAME)
    public AbacDecider abacDecider(AbacSnapshotHolder snapshotHolder,
                                   ObjectProvider<MeterRegistry> meterRegistryProvider) {
        return new AbacDecider(snapshotHolder, meterRegistryProvider.getIfAvailable());
    }

    /**
     * 对象级判权切面
     *
     * @param decider 数据策略判定器
     * @return 切面
     */
    @Bean(name = ASPECT_BEAN_NAME)
    @ConditionalOnMissingBean(name = ASPECT_BEAN_NAME)
    public DataResourceAspect dataResourceAspect(AbacDecider decider) {
        return new DataResourceAspect(decider);
    }

    /**
     * 字段级脱敏 Jackson 定制器：向 Spring MVC 的 JsonMapper 注册 {@link AbacFieldMaskingModule}
     *
     * @param decider 数据策略判定器
     * @return Jackson 构建定制器
     */
    @Bean(name = FIELD_CUSTOMIZER_BEAN_NAME)
    @ConditionalOnMissingBean(name = FIELD_CUSTOMIZER_BEAN_NAME)
    public JsonMapperBuilderCustomizer abacFieldMaskingCustomizer(AbacDecider decider) {
        return builder -> builder.addModule(new AbacFieldMaskingModule(decider));
    }

    /**
     * 行级过滤 MyBatis 拦截器（ABAC-M3）：仅当 {@code whale.abac.row.enabled=true} 时装配，
     * 且只对 {@code whale.abac.row.tables} 登记的表注入行过滤条件
     *
     * @param snapshotHolder 策略快照持有者
     * @param properties 数据策略配置
     * @param meterRegistryProvider 指标注册表（可选）
     * @return 行过滤拦截器
     */
    @Bean(name = ROW_INTERCEPTOR_BEAN_NAME)
    @ConditionalOnMissingBean(name = ROW_INTERCEPTOR_BEAN_NAME)
    @ConditionalOnProperty(prefix = "whale.abac.row", name = "enabled", havingValue = "true")
    public AbacRowInterceptor abacRowInterceptor(AbacSnapshotHolder snapshotHolder, AbacProperties properties,
                                                 ObjectProvider<MeterRegistry> meterRegistryProvider) {
        AbacRowFilter rowFilter = new AbacRowFilter(snapshotHolder, meterRegistryProvider.getIfAvailable());
        return new AbacRowInterceptor(rowFilter, properties.getRow().getTables());
    }
}
