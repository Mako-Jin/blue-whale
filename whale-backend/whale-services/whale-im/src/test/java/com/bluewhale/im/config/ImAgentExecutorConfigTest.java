package com.bluewhale.im.config;

import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link ImAgentExecutorConfig} 单元测试：拒绝策略显式、租户上下文随任务传播。
 *
 * @author BlueWhale
 */
class ImAgentExecutorConfigTest {

    private static final long TENANT_ID = 42L;

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("拒绝策略显式声明为 AbortPolicy（队列满时由调用方降级，不静默丢弃）")
    void shouldUseAbortPolicy() {
        ThreadPoolTaskExecutor executor = new ImAgentExecutorConfig().imAgentExecutor(1);
        try {
            ThreadPoolExecutor pool = executor.getThreadPoolExecutor();
            assertNotNull(pool);
            assertTrue(pool.getRejectedExecutionHandler() instanceof ThreadPoolExecutor.AbortPolicy);
        } finally {
            executor.shutdown();
        }
    }

    @Test
    @DisplayName("租户上下文传播到工作线程，执行完不残留")
    void shouldPropagateTenantContextToWorker() throws InterruptedException {
        ThreadPoolTaskExecutor executor = new ImAgentExecutorConfig().imAgentExecutor(1);
        try {
            AtomicReference<Long> seen = new AtomicReference<>();
            AtomicReference<Long> after = new AtomicReference<>();
            CountDownLatch done = new CountDownLatch(1);
            TenantContext.set(TENANT_ID);
            try {
                executor.execute(() -> {
                    seen.set(TenantContext.get());
                    done.countDown();
                });
            } finally {
                TenantContext.clear();
            }
            assertTrue(done.await(5, TimeUnit.SECONDS), "任务应在 5 秒内执行");
            assertEquals(Long.valueOf(TENANT_ID), seen.get());

            /* 第二次任务不带租户提交：工作线程必须回到「无租户」，不能残留上一任务的租户 */
            CountDownLatch second = new CountDownLatch(1);
            executor.execute(() -> {
                after.set(TenantContext.get());
                second.countDown();
            });
            assertTrue(second.await(5, TimeUnit.SECONDS), "任务应在 5 秒内执行");
            assertNull(after.get());
        } finally {
            executor.shutdown();
        }
    }
}
