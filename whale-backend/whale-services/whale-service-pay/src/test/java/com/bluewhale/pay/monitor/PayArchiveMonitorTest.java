package com.bluewhale.pay.monitor;

import com.bluewhale.pay.config.PayArchiveProperties;
import com.bluewhale.pay.mapper.PayArchiveMapper;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Duration;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link PayArchiveMonitor} 单元测试：指标按表分标签、断流天数语义、积压刷新与失败兜底。
 *
 * <p>这些断言钉的是「监控自己不能骗人」：断流天数必须是 -1 而不是 0（0 会让告警规则
 * 把「从未成功」误判成「今天刚好成功」），刷新失败必须沿用上次值而不是清零
 * （清零会让积压曲线凭空回落，看起来像"自己好了"）。</p>
 *
 * @author BlueWhale
 */
class PayArchiveMonitorTest {

    private final PayArchiveMapper payArchiveMapper = mock(PayArchiveMapper.class);

    private final PayArchiveProperties properties = new PayArchiveProperties();

    private final SimpleMeterRegistry registry = new SimpleMeterRegistry();

    private final PayArchiveMonitor monitor =
            new PayArchiveMonitor(payArchiveMapper, properties, registry);

    /**
     * 搬迁行数按表分标签累加（两个标签不能串味）
     */
    @Test
    @DisplayName("搬迁行数按表分标签累加")
    void shouldCountArchivedRowsByTable() {
        monitor.recordArchived(PayArchiveMonitor.TABLE_TRANSACTION, 3);
        monitor.recordArchived(PayArchiveMonitor.TABLE_TRANSACTION, 2);
        monitor.recordArchived(PayArchiveMonitor.TABLE_NOTIFY_TASK, 7);

        assertEquals(5d, registry.get("pay.archive.rows")
                .tag("table", PayArchiveMonitor.TABLE_TRANSACTION).counter().count());
        assertEquals(7d, registry.get("pay.archive.rows")
                .tag("table", PayArchiveMonitor.TABLE_NOTIFY_TASK).counter().count());
    }

    /**
     * 失败次数同样按表分开：只有流水搬不动和两段都搬不动，处置动作完全不同
     */
    @Test
    @DisplayName("失败次数按表分标签计数")
    void shouldCountFailuresByTable() {
        monitor.recordFailure(PayArchiveMonitor.TABLE_TRANSACTION);
        monitor.recordFailure(PayArchiveMonitor.TABLE_TRANSACTION);
        monitor.recordFailure(PayArchiveMonitor.TABLE_NOTIFY_TASK);

        assertEquals(2d, registry.get("pay.archive.failures")
                .tag("table", PayArchiveMonitor.TABLE_TRANSACTION).counter().count());
        assertEquals(1d, registry.get("pay.archive.failures")
                .tag("table", PayArchiveMonitor.TABLE_NOTIFY_TASK).counter().count());
    }

    /**
     * 断流天数：从未成功给 -1，成功后给 0；-1 与 0 必须可区分
     */
    @Test
    @DisplayName("断流天数：从未成功为 -1，成功后为 0")
    void shouldReportStaleDaysSemantics() {
        assertEquals(PayArchiveMonitor.UNINITIALIZED, monitor.staleDays());
        assertEquals(-1d, registry.get("pay.archive.stale.days").gauge().value());

        monitor.recordSuccess();

        assertEquals(0L, monitor.staleDays());
        assertEquals(0d, registry.get("pay.archive.stale.days").gauge().value());
    }

    /**
     * 积压刷新：两个表各查各的截止时间（流水 180 天、通知 30 天）
     */
    @Test
    @DisplayName("积压刷新按各自保留期取截止时间")
    void shouldRefreshBacklogWithOwnCutoff() {
        when(payArchiveMapper.countTransactionBacklog(any())).thenReturn(12L);
        when(payArchiveMapper.countNotifyTaskBacklog(any())).thenReturn(4L);

        monitor.refreshBacklog();

        assertEquals(12d, registry.get("pay.archive.hot.backlog")
                .tag("table", PayArchiveMonitor.TABLE_TRANSACTION).gauge().value());
        assertEquals(4d, registry.get("pay.archive.hot.backlog")
                .tag("table", PayArchiveMonitor.TABLE_NOTIFY_TASK).gauge().value());
        assertEquals(16L, monitor.hotBacklogTotal());

        ArgumentCaptor<LocalDateTime> transactionCutoff = ArgumentCaptor.forClass(LocalDateTime.class);
        ArgumentCaptor<LocalDateTime> notifyCutoff = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(payArchiveMapper).countTransactionBacklog(transactionCutoff.capture());
        verify(payArchiveMapper).countNotifyTaskBacklog(notifyCutoff.capture());
        assertEquals(properties.getTransactionRetentionDays(),
                Duration.between(transactionCutoff.getValue(), LocalDateTime.now()).toDays());
        assertEquals(properties.getNotifySuccessRetentionDays(),
                Duration.between(notifyCutoff.getValue(), LocalDateTime.now()).toDays());
    }

    /**
     * 查询失败沿用上次值：清零会让积压曲线凭空回落，像"积压自己好了"
     */
    @Test
    @DisplayName("积压查询失败沿用上次值")
    void shouldKeepLastValueWhenBacklogQueryFails() {
        when(payArchiveMapper.countTransactionBacklog(any())).thenReturn(99L);
        monitor.refreshBacklog();

        when(payArchiveMapper.countTransactionBacklog(any())).thenThrow(new IllegalStateException("连接超时"));
        monitor.refreshBacklog();

        assertEquals(99d, registry.get("pay.archive.hot.backlog")
                .tag("table", PayArchiveMonitor.TABLE_TRANSACTION).gauge().value(),
                "查询失败不该把已观测到的积压抹成 0");
    }

    /**
     * 容量与超期：超期截止时间必须用合规保留期（5 年），不是热表保留期（180 天）
     */
    @Test
    @DisplayName("容量与超期按合规保留期计算")
    void shouldRefreshCapacityWithComplianceCutoff() {
        when(payArchiveMapper.countTransactionHistory()).thenReturn(1000L);
        when(payArchiveMapper.countNotifyTaskHistory()).thenReturn(200L);
        when(payArchiveMapper.countTransactionHistoryOverdue(any())).thenReturn(3L);
        when(payArchiveMapper.countNotifyTaskHistoryOverdue(any())).thenReturn(1L);

        monitor.refreshCapacity();

        assertEquals(1000d, registry.get("pay.archive.history.rows")
                .tag("table", PayArchiveMonitor.TABLE_TRANSACTION).gauge().value());
        assertEquals(3d, registry.get("pay.archive.history.overdue")
                .tag("table", PayArchiveMonitor.TABLE_TRANSACTION).gauge().value());
        assertEquals(1d, registry.get("pay.archive.history.overdue")
                .tag("table", PayArchiveMonitor.TABLE_NOTIFY_TASK).gauge().value());

        ArgumentCaptor<LocalDateTime> cutoff = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(payArchiveMapper).countTransactionHistoryOverdue(cutoff.capture());
        long days = Duration.between(cutoff.getValue(), LocalDateTime.now()).toDays();
        assertEquals(PayArchiveProperties.COMPLIANCE_FLOOR_DAYS, days,
                "超期口径必须按合规保留期（1825 天），否则会误报需要清理的资金证据");
    }

    /**
     * 概览读到的积压：尚未刷新过时按 0 计，不能把 -1 当成"负数行"
     */
    @Test
    @DisplayName("未刷新过的积压按 0 计")
    void shouldTreatUninitializedBacklogAsZero() {
        assertEquals(0L, monitor.hotBacklogTotal());
        assertTrue(registry.get("pay.archive.hot.backlog")
                .tag("table", PayArchiveMonitor.TABLE_NOTIFY_TASK).gauge().value() < 0d,
                "指标本身保留 -1，用于区分「没数」与「真是 0」");
    }
}
