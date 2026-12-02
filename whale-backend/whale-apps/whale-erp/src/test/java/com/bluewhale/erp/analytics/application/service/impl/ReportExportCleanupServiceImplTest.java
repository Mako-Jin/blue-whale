package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.erp.analytics.application.port.ReportFileStorePort;
import com.bluewhale.erp.analytics.domain.model.ReportExportFormat;
import com.bluewhale.erp.analytics.domain.model.ReportExportStatus;
import com.bluewhale.erp.analytics.domain.model.ReportExportTask;
import com.bluewhale.erp.analytics.domain.repository.ReportExportTaskRepository;
import com.bluewhale.erp.common.ReportExportProperties;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ReportExportCleanupServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class ReportExportCleanupServiceImplTest {

    private final ReportExportTaskRepository taskRepository = mock(ReportExportTaskRepository.class);

    private final ReportFileStorePort fileStorePort = mock(ReportFileStorePort.class);

    private final ReportExportProperties properties = new ReportExportProperties();

    private final ReportExportCleanupServiceImpl service =
            new ReportExportCleanupServiceImpl(taskRepository, fileStorePort, properties);

    @Test
    @DisplayName("删除文件后物理删除过期任务记录")
    void shouldPurgeExpiredTaskAndFile() {
        ReportExportTask success = task(1L, "RPTEXP-1", 5L);
        ReportExportTask failed = task(2L, "RPTEXP-2", null);
        when(taskRepository.listExpired(any(LocalDateTime.class), anyInt()))
                .thenReturn(List.of(success, failed));

        int purged = service.cleanupExpired();

        assertEquals(2, purged);
        verify(fileStorePort).delete(5L);
        verify(fileStorePort, never()).delete(null);
        verify(taskRepository).deleteById(1L);
        verify(taskRepository).deleteById(2L);
    }

    @Test
    @DisplayName("文件删除失败保留任务记录待下次重试")
    void shouldKeepRecordWhenFileDeletionFails() {
        ReportExportTask success = task(1L, "RPTEXP-1", 5L);
        when(taskRepository.listExpired(any(LocalDateTime.class), anyInt()))
                .thenReturn(List.of(success));
        doThrow(new IllegalStateException("文件服务不可用"))
                .when(fileStorePort).delete(5L);

        int purged = service.cleanupExpired();

        assertEquals(0, purged);
        verify(taskRepository, never()).deleteById(1L);
    }

    @Test
    @DisplayName("保留天数非正数时关闭清理")
    void shouldSkipWhenRetentionDisabled() {
        properties.setRetentionDays(0);

        int purged = service.cleanupExpired();

        assertEquals(0, purged);
        verify(taskRepository, never()).listExpired(any(LocalDateTime.class), anyInt());
    }

    /**
     * 构造过期任务。
     *
     * @param id     主键
     * @param taskNo 任务号
     * @param fileId 文件ID
     * @return 任务
     */
    private ReportExportTask task(Long id, String taskNo, Long fileId) {
        ReportExportTask task = new ReportExportTask();
        task.setId(id);
        task.setTaskNo(taskNo);
        task.setReportNo("RPT-001");
        task.setFormat(ReportExportFormat.XLSX);
        task.setStatus(ReportExportStatus.SUCCESS);
        task.setFileId(fileId);
        return task;
    }
}
