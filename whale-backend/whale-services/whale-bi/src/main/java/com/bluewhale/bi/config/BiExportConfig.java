package com.bluewhale.bi.config;

import com.bluewhale.common.tenant.TenantContextTaskDecorator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * BI 导出线程池配置。
 *
 * <p>导出是「取数 + 生成 CSV + 上传文件」的长任务，必须与请求线程解耦：同步执行会撞网关
 * 60s 超时，且把 Tomcat 工作线程长期占住。线程数刻意压得很小（1~2）——导出本身是低频
 * 运维动作，放开并发只会同时打爆业务库。</p>
 *
 * <p>装饰器用平台统一的 {@link TenantContextTaskDecorator}：提交线程捕获租户，执行线程绑定，
 * 否则异步线程里租户插件不过滤，导出会跨租户取数。</p>
 *
 * @author BlueWhale
 */
@Configuration
public class BiExportConfig {

    /**
     * 导出执行器。
     *
     * @return 线程池
     */
    @Bean(name = "biExportExecutor")
    public ThreadPoolTaskExecutor biExportExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(2);
        executor.setQueueCapacity(200);
        executor.setThreadNamePrefix("bi-export-");
        executor.setTaskDecorator(new TenantContextTaskDecorator());
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(30);
        executor.initialize();
        return executor;
    }
}
