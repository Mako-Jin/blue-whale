package com.bluewhale.erp.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * 报表异步导出线程池配置。
 *
 * <p>导出属于重任务（聚合查询 + 文件渲染），并发与队列都有上限：核心 1、最大 2、
 * 队列 50，避免把数据库连接与堆内存打满；关闭时等待在途任务完成，防止文件半途丢失。</p>
 *
 * @author BlueWhale
 */
@Configuration(proxyBeanMethods = false)
public class ReportExportAsyncConfig {

    /**
     * 报表导出专用线程池。
     *
     * @return 线程池执行器
     */
    @Bean(name = "reportExportExecutor")
    public ThreadPoolTaskExecutor reportExportExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(2);
        executor.setQueueCapacity(50);
        executor.setThreadNamePrefix("erp-report-export-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(30);
        executor.initialize();
        return executor;
    }
}
