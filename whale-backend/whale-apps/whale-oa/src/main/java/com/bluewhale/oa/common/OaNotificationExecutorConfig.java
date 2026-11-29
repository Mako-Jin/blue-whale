package com.bluewhale.oa.common;

import com.bluewhale.common.tenant.TenantContextTaskDecorator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.ThreadPoolExecutor;

/**
 * OA 通知线程池配置。
 *
 * <p>审批通知与审批主流程隔离：事务提交后异步投递，消息服务抖动不拉长审批接口耗时。</p>
 *
 * <p><b>必须挂 {@link TenantContextTaskDecorator}</b>：{@code @TransactionalEventListener}
 * 的 afterCommit 回调跑在这个池里，而 {@code TenantContext} 是普通 ThreadLocal，不传递给
 * 子线程。少了这一步，线程里没有租户 → 通讯录解析（{@code /user/v1/internal/directory}）
 * 返回「缺少租户上下文，请通过网关访问」→ 账号匹配不到用户 → 待办/抄送/催办通知
 * **全部被静默跳过**（只在日志留一条 WARN），接口永远 200。
 * 2026-11-29 实跑复现，pdm/pm 的同名线程池早就挂了装饰器，OA 漏了。</p>
 *
 * @author BlueWhale
 */
@Configuration
public class OaNotificationExecutorConfig {

    /** 队列容量：通知为尽力而为，积压过多时丢弃，避免拖垮主流程 */
    private static final int QUEUE_CAPACITY = 200;

    /**
     * 审批通知线程池。
     *
     * @return 通知线程池
     */
    @Bean("oaNotificationExecutor")
    public ThreadPoolTaskExecutor oaNotificationExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(4);
        executor.setQueueCapacity(QUEUE_CAPACITY);
        executor.setThreadNamePrefix("oa-notify-");
        executor.setTaskDecorator(new TenantContextTaskDecorator());
        executor.setRejectedExecutionHandler(new ThreadPoolExecutor.DiscardPolicy());
        executor.initialize();
        return executor;
    }
}
