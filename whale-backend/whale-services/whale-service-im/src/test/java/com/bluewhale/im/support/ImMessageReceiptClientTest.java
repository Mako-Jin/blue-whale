package com.bluewhale.im.support;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link ImMessageReceiptClient} 单元测试：标识识别与回执队列容量。
 *
 * @author BlueWhale
 */
class ImMessageReceiptClientTest {

    @Test
    @DisplayName("只识别消息服务生成的 msg-<消息ID>-<用户ID> 形态")
    void shouldRecognizeMessageServiceClientId() {
        assertTrue(ImMessageReceiptClient.isMessageServiceClientId("msg-1234567890123456789-9876543210987654321"));
        assertFalse(ImMessageReceiptClient.isMessageServiceClientId("pm-ASSIGN-101-1"));
        assertFalse(ImMessageReceiptClient.isMessageServiceClientId("msg-abc-1"));
        assertFalse(ImMessageReceiptClient.isMessageServiceClientId(null));
    }

    @Test
    @DisplayName("标识归属用户需与接收人一致才上报送达")
    void shouldMatchUserInClientId() {
        assertTrue(ImMessageReceiptClient.matchesUser("msg-1-900", 900L));
        assertFalse(ImMessageReceiptClient.matchesUser("msg-1-900", 901L));
        assertFalse(ImMessageReceiptClient.matchesUser("msg-1-900", null));
        assertFalse(ImMessageReceiptClient.matchesUser(null, 900L));
    }

    @Test
    @DisplayName("回执队列有界：饱和后丢弃最旧回执，不抛异常也不增长")
    void shouldDiscardOldestWhenQueueSaturated() throws InterruptedException {
        ThreadPoolExecutor pool = ImMessageReceiptClient.newReceiptExecutor(2);
        CountDownLatch release = new CountDownLatch(1);
        try {
            /* 占住唯一工作线程，让后续任务只能排队 */
            pool.execute(() -> awaitQuietly(release));
            pool.execute(() -> { });
            pool.execute(() -> { });
            assertDoesNotThrow(() -> pool.execute(() -> { }),
                    "队列满时应丢弃最旧回执，而不是抛 RejectedExecutionException");
            assertEquals(2, pool.getQueue().size(), "队列长度不得超过容量");
            assertEquals(1, pool.getCorePoolSize());
        } finally {
            release.countDown();
            pool.shutdownNow();
        }
    }

    /**
     * 阻塞等待测试放行信号。
     *
     * @param latch 放行信号
     */
    private static void awaitQuietly(CountDownLatch latch) {
        try {
            latch.await(5, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
