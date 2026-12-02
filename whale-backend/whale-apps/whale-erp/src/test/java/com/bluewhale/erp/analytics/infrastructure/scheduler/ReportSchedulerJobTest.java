package com.bluewhale.erp.analytics.infrastructure.scheduler;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ReportSchedulerJob} 单元测试。
 *
 * @author BlueWhale
 */
class ReportSchedulerJobTest {

    private final ReportScheduleLockRunner lockRunner = mock(ReportScheduleLockRunner.class);

    private final ReportSchedulerJob job = new ReportSchedulerJob(lockRunner);

    @Test
    @DisplayName("正常调度委托持锁执行器")
    void shouldDelegateToLockRunner() {
        when(lockRunner.runDueSchedules()).thenReturn(2);

        job.runDueSchedules();

        verify(lockRunner).runDueSchedules();
    }

    @Test
    @DisplayName("锁被其他实例持有则静默跳过本轮")
    void shouldSkipWhenLockHeldByOtherInstance() {
        when(lockRunner.runDueSchedules())
                .thenThrow(new BizException(ErrorCode.LOCK_ACQUIRE_FAILED));

        assertDoesNotThrow(job::runDueSchedules);
        verify(lockRunner).runDueSchedules();
    }

    @Test
    @DisplayName("非锁冲突异常继续上抛")
    void shouldPropagateOtherExceptions() {
        when(lockRunner.runDueSchedules())
                .thenThrow(new BizException(ErrorCode.SYSTEM_ERROR));

        BizException exception = assertThrows(BizException.class, job::runDueSchedules);

        assertEquals(ErrorCode.SYSTEM_ERROR.getCode(), exception.getCode());
    }
}
