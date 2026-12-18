package com.bluewhale.common.security.abac;

import com.bluewhale.auth.sdk.annotation.DataResource;
import io.micrometer.core.instrument.MeterRegistry;
import org.aspectj.lang.annotation.Aspect;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import tools.jackson.databind.ObjectMapper;

/**
 * 数据策略（ABAC-M1）自动配置。
 *
 * <p>仅在 Servlet Web 应用且 {@code whale.abac.enabled=true}（默认 {@code false}）时装配：
 * {@link AbacSnapshotHolder}（启动加载 + 定时/广播刷新 auth 下发的策略快照）、
 * {@link AbacDecider}（DENY 优先、默认拒绝的对象级判定）、{@link DataResourceAspect}
 * （拦截 {@link DataResource} 标注的服务方法）。</p>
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

    /**
     * 本地数据策略快照
     *
     * @param properties 数据策略配置
     * @param environment 环境
     * @param redissonProvider Redisson 客户端（可选）
     * @param objectMapper Jackson 序列化器
     * @return 策略快照持有者
     */
    @Bean(name = SNAPSHOT_HOLDER_BEAN_NAME)
    @ConditionalOnMissingBean(name = SNAPSHOT_HOLDER_BEAN_NAME)
    public AbacSnapshotHolder abacSnapshotHolder(AbacProperties properties, Environment environment,
                                                 ObjectProvider<RedissonClient> redissonProvider,
                                                 ObjectMapper objectMapper) {
        return new AbacSnapshotHolder(properties, environment, redissonProvider, objectMapper);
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
}
