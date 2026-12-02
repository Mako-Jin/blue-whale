package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.erp.analytics.application.port.ReportFileStorePort;
import com.bluewhale.erp.analytics.application.port.ReportPdfWriter;
import com.bluewhale.erp.analytics.application.port.ReportXlsxWriter;
import com.bluewhale.erp.analytics.application.service.ReportAppService;
import com.bluewhale.erp.analytics.application.view.CubeResultView;
import com.bluewhale.erp.analytics.application.view.CubeRowView;
import com.bluewhale.erp.analytics.domain.model.AnalyticsStatus;
import com.bluewhale.erp.analytics.domain.model.ReportExportFormat;
import com.bluewhale.erp.analytics.domain.model.ReportExportStatus;
import com.bluewhale.erp.analytics.domain.model.ReportExportTask;
import com.bluewhale.erp.analytics.domain.repository.ReportExportTaskRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ReportExportTaskWorker} 单元测试。
 *
 * @author BlueWhale
 */
class ReportExportTaskWorkerTest {

    private final ReportExportTaskRepository taskRepository = mock(ReportExportTaskRepository.class);

    private final ReportAppService reportAppService = mock(ReportAppService.class);

    private final ReportXlsxWriter xlsxWriter = mock(ReportXlsxWriter.class);

    private final ReportPdfWriter pdfWriter = mock(ReportPdfWriter.class);

    private final ReportFileStorePort fileStorePort = mock(ReportFileStorePort.class);

    private final ReportExportTaskWorker worker = new ReportExportTaskWorker(taskRepository,
            reportAppService, xlsxWriter, pdfWriter, fileStorePort);

    @Test
    @DisplayName("导出成功上传文件并回写 SUCCESS")
    void shouldCompleteSuccessfully() {
        ReportExportTask task = task(ReportExportFormat.XLSX);
        when(taskRepository.findByTaskNo("RPTEXP-1")).thenReturn(Optional.of(task));
        CubeRowView row = new CubeRowView();
        row.setDimensionKey("C001");
        CubeResultView cube = new CubeResultView();
        cube.setMetricType(AnalyticsStatus.METRIC_REVENUE);
        cube.setRows(List.of(row));
        when(reportAppService.execute("RPT-001", LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30)))
                .thenReturn(cube);
        byte[] bytes = new byte[] {1, 2, 3, 4};
        when(xlsxWriter.writeXlsx(cube)).thenReturn(bytes);
        when(fileStorePort.upload(bytes, "RPTEXP-1.xlsx", 9L)).thenReturn(7L);

        worker.run("RPTEXP-1", 1L, 9L);

        assertEquals(ReportExportStatus.SUCCESS, task.getStatus());
        assertEquals(7L, task.getFileId());
        assertEquals("RPTEXP-1.xlsx", task.getFileName());
        assertEquals(4L, task.getFileSize());
        assertEquals(1, task.getRowCount());
        assertNotNull(task.getFinishedAt());
        verify(taskRepository, times(2)).update(task);
    }

    @Test
    @DisplayName("导出异常回写 FAILED 与失败原因")
    void shouldMarkFailedOnException() {
        ReportExportTask task = task(ReportExportFormat.PDF);
        when(taskRepository.findByTaskNo("RPTEXP-1")).thenReturn(Optional.of(task));
        when(reportAppService.execute(any(), any(), any()))
                .thenThrow(new IllegalStateException("聚合失败"));

        worker.run("RPTEXP-1", 1L, 9L);

        assertEquals(ReportExportStatus.FAILED, task.getStatus());
        assertEquals("聚合失败", task.getErrorMessage());
        assertNotNull(task.getFinishedAt());
        verify(taskRepository, times(2)).update(task);
    }

    /**
     * 构造导出任务。
     *
     * @param format 导出格式
     * @return 任务
     */
    private ReportExportTask task(ReportExportFormat format) {
        ReportExportTask task = new ReportExportTask();
        task.setId(1L);
        task.setTaskNo("RPTEXP-1");
        task.setReportNo("RPT-001");
        task.setFormat(format);
        task.setStatus(ReportExportStatus.PENDING);
        task.setFromDate(LocalDate.of(2026, 11, 1));
        task.setToDate(LocalDate.of(2026, 11, 30));
        task.setRequestedBy(9L);
        return task;
    }
}
