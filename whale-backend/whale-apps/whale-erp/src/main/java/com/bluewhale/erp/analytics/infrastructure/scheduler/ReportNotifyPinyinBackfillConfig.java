package com.bluewhale.erp.analytics.infrastructure.scheduler;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * 通知任务拼音回填线程池配置。
 *
 * <p>启动回填与定时回填共用单线程，避免并发回填同一批任务。</p>
 *
 * @author BlueWhale
 */
@Configuration
public class ReportNotifyPinyinBackfillConfig {

    /**
     * 拼音回填单线程执行器。
     *
     * @return 单线程执行器
     */
    @Bean(name = "reportNotifyPinyinBackfillExecutor")
    public ThreadPoolTaskExecutor reportNotifyPinyinBackfillExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(1);
        executor.setThreadNamePrefix("report-pinyin-backfill-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.initialize();
        return executor;
    }
}
