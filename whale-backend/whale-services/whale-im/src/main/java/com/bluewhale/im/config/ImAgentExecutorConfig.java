package com.bluewhale.im.config;

import com.bluewhale.common.tenant.TenantContextTaskDecorator;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.ThreadPoolExecutor;

/**
 * 机器人流式调用线程池。
 *
 * <p>流式回答在独立线程执行，避免占用发送消息的 HTTP 请求线程；线程池由 Spring 管理，
 * 应用关闭时等待在途任务完成。</p>
 *
 * <p><b>必须挂 {@link TenantContextTaskDecorator}</b>：机器人回复在异步线程落库，
 * 租户插件以 {@code TenantContext} 为空作为「跳过隔离」条件，不传播会导致回复查询不带租户条件、
 * {@code im_message.tenant_id} 落到默认租户。</p>
 *
 * <p><b>拒绝策略显式声明为 {@link ThreadPoolExecutor.AbortPolicy}</b>：队列（200）打满时
 * 抛 {@link java.util.concurrent.RejectedExecutionException}，由调用方
 * {@code ImAgentChatService#onUserMessage} 捕获后降级为「助手繁忙」提示，
 * 避免消息已落库、HTTP 却返回 500。</p>
 *
 * @author BlueWhale
 */
@Configuration
public class ImAgentExecutorConfig {

    /** 排队上限：饱和后由调用方降级为繁忙提示 */
    private static final int QUEUE_CAPACITY = 200;

    /**
     * 构造智能体调用线程池。
     *
     * @param poolSize 并发线程数
     * @return 线程池执行器
     */
    @Bean("imAgentExecutor")
    public ThreadPoolTaskExecutor imAgentExecutor(
            @Value("${whale.im.agent.pool-size:4}") int poolSize) {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(poolSize);
        executor.setMaxPoolSize(poolSize);
        executor.setQueueCapacity(QUEUE_CAPACITY);
        executor.setThreadNamePrefix("im-agent-");
        /* 租户上下文随任务传播：机器人回复落库必须带真实租户，否则会写进默认租户 */
        executor.setTaskDecorator(new TenantContextTaskDecorator());
        /* 显式声明，不依赖 ThreadPoolTaskExecutor 的默认值（易随版本变化） */
        executor.setRejectedExecutionHandler(new ThreadPoolExecutor.AbortPolicy());
        executor.setWaitForTasksToCompleteOnShutdown(true);
        /* 流式回答最长 120s，但停机只等 30s：再长会拖过 K8s 优雅终止窗口，
           未完成的回答由客户端重试，数据库仍是事实源 */
        executor.setAwaitTerminationSeconds(30);
        executor.initialize();
        return executor;
    }
}
