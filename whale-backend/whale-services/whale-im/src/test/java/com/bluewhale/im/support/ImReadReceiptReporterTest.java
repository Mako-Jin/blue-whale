package com.bluewhale.im.support;

import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.im.mapper.ImMessageMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executor;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ImReadReceiptReporter} 单元测试：后台补传、租户传播、饱和与异常降级。
 *
 * @author BlueWhale
 */
class ImReadReceiptReporterTest {

    private static final long CONVERSATION_ID = 100L;

    private static final long TENANT_ID = 7L;

    private final ImMessageMapper messageMapper = mock(ImMessageMapper.class);

    private final ImMessageReceiptClient receiptClient = mock(ImMessageReceiptClient.class);

    @AfterEach
    void clearTenant() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("按租户分组回传：区间内消息服务通知逐个上报已读")
    void shouldReportGroupedByTenant() {
        ImReadReceiptReporter reporter = new ImReadReceiptReporter(messageMapper, receiptClient, Runnable::run);
        when(messageMapper.selectMaps(any())).thenReturn(List.of(
                row(TENANT_ID, "msg-1-9"),
                row(TENANT_ID, "msg-2-9")));

        reporter.reportAfterRead(CONVERSATION_ID, 3L, 9L);

        verify(receiptClient).reportRead(TENANT_ID, List.of("msg-1-9", "msg-2-9"));
    }

    @Test
    @DisplayName("缺少租户或幂等键的行跳过，不误报")
    void shouldSkipIncompleteRows() {
        ImReadReceiptReporter reporter = new ImReadReceiptReporter(messageMapper, receiptClient, Runnable::run);
        List<Map<String, Object>> rows = new ArrayList<>();
        rows.add(row(null, "msg-1-9"));
        Map<String, Object> noId = new LinkedHashMap<>();
        noId.put("tenant_id", TENANT_ID);
        rows.add(noId);
        when(messageMapper.selectMaps(any())).thenReturn(rows);

        reporter.reportAfterRead(CONVERSATION_ID, 3L, 9L);

        verify(receiptClient, never()).reportRead(any(), any());
    }

    @Test
    @DisplayName("游标未前进时不提交任务")
    void shouldSkipWhenCursorNotAdvanced() {
        AtomicReference<Boolean> submitted = new AtomicReference<>(false);
        Executor executor = task -> submitted.set(true);
        ImReadReceiptReporter reporter = new ImReadReceiptReporter(messageMapper, receiptClient, executor);

        reporter.reportAfterRead(CONVERSATION_ID, 9L, 9L);
        reporter.reportAfterRead(null, 1L, 9L);

        assertEquals(Boolean.FALSE, submitted.get());
    }

    @Test
    @DisplayName("队列饱和时丢弃本次回执，不向调用方抛异常")
    void shouldSwallowRejection() {
        Executor saturated = task -> {
            throw new RejectedExecutionException("full");
        };
        ImReadReceiptReporter reporter = new ImReadReceiptReporter(messageMapper, receiptClient, saturated);

        assertDoesNotThrow(() -> reporter.reportAfterRead(CONVERSATION_ID, 1L, 9L));
    }

    @Test
    @DisplayName("查询失败只记日志，不影响已读主流程")
    void shouldSwallowQueryFailure() {
        ImReadReceiptReporter reporter = new ImReadReceiptReporter(messageMapper, receiptClient, Runnable::run);
        when(messageMapper.selectMaps(any())).thenThrow(new IllegalStateException("db down"));

        assertDoesNotThrow(() -> reporter.reportAfterRead(CONVERSATION_ID, 1L, 9L));
    }

    @Test
    @DisplayName("租户传播到工作线程，任务结束后不残留")
    void shouldPropagateTenantToWorker() throws InterruptedException {
        ThreadPoolExecutor pool = ImReadReceiptReporter.newReceiptExecutor(4);
        ImReadReceiptReporter reporter = new ImReadReceiptReporter(messageMapper, receiptClient, pool);
        AtomicReference<Long> seen = new AtomicReference<>();
        CountDownLatch latch = new CountDownLatch(1);
        when(messageMapper.selectMaps(any())).thenAnswer(invocation -> {
            seen.set(TenantContext.get());
            latch.countDown();
            return List.of();
        });

        TenantContext.set(TENANT_ID);
        try {
            reporter.reportAfterRead(CONVERSATION_ID, 1L, 9L);
        } finally {
            TenantContext.clear();
        }
        assertTrue(latch.await(5, TimeUnit.SECONDS), "补传任务应在 5 秒内执行");
        assertEquals(Long.valueOf(TENANT_ID), seen.get());

        /* 同一工作线程再跑一个空任务：租户必须已复位 */
        AtomicReference<Long> leftover = new AtomicReference<>();
        CountDownLatch second = new CountDownLatch(1);
        pool.execute(() -> {
            leftover.set(TenantContext.get());
            second.countDown();
        });
        assertTrue(second.await(5, TimeUnit.SECONDS));
        assertNull(leftover.get());
        pool.shutdownNow();
    }

    /**
     * 构造一行投影结果。
     *
     * @param tenantId    租户ID
     * @param clientMsgId 投递幂等键
     * @return 行数据
     */
    private static Map<String, Object> row(Long tenantId, String clientMsgId) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("tenant_id", tenantId);
        row.put("client_msg_id", clientMsgId);
        return row;
    }
}
