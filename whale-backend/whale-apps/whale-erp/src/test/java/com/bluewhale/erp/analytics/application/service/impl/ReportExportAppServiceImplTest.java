package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.analytics.application.event.ReportExportTaskCreatedEvent;
import com.bluewhale.erp.analytics.application.port.ReportFileStorePort;
import com.bluewhale.erp.analytics.application.service.ReportExportAppService;
import com.bluewhale.erp.analytics.application.view.ReportExportTaskView;
import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;
import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportExportFormat;
import com.bluewhale.erp.analytics.domain.model.ReportExportStatus;
import com.bluewhale.erp.analytics.domain.model.ReportExportTask;
import com.bluewhale.erp.analytics.domain.repository.ReportExportTaskRepository;
import com.bluewhale.erp.analytics.domain.repository.ReportRepository;
import com.bluewhale.erp.common.ErpErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link ReportExportAppServiceImpl} 单元测试。
 *
 * @author BlueWhale
 */
class ReportExportAppServiceImplTest {

    private final ReportExportTaskRepository taskRepository = mock(ReportExportTaskRepository.class);

    private final ReportRepository reportRepository = mock(ReportRepository.class);

    private final ReportFileStorePort fileStorePort = mock(ReportFileStorePort.class);

    private final ApplicationEventPublisher eventPublisher = mock(ApplicationEventPublisher.class);

    private final ReportExportAppServiceImpl service =
            new ReportExportAppServiceImpl(taskRepository, reportRepository, fileStorePort, eventPublisher);

    @Test
    @DisplayName("创建异步导出任务落库 PENDING 并发布事件")
    void shouldCreatePendingTask() {
        when(reportRepository.findDefinitionByNo("RPT-001"))
                .thenReturn(Optional.of(definition("RPT-001")));
        when(taskRepository.countByPrefix(any())).thenReturn(0L);

        ReportExportTaskView view = service.create("RPT-001", "PDF",
                LocalDate.of(2026, 11, 1), LocalDate.of(2026, 11, 30), 9L);

        assertTrue(view.getTaskNo().startsWith("RPTEXP-"));
        assertTrue(view.getTaskNo().endsWith("-0001"));
        assertEquals(ReportExportStatus.PENDING.name(), view.getStatus());
        assertEquals("PDF", view.getFormat());
        assertEquals(9L, view.getRequestedBy());
        ArgumentCaptor<ReportExportTask> captured = ArgumentCaptor.forClass(ReportExportTask.class);
        verify(taskRepository).insert(captured.capture());
        assertEquals(ReportExportFormat.PDF, captured.getValue().getFormat());
        verify(eventPublisher).publishEvent(any(ReportExportTaskCreatedEvent.class));
    }

    @Test
    @DisplayName("报表不存在拒绝创建异步导出任务")
    void shouldRejectMissingReport() {
        when(reportRepository.findDefinitionByNo("RPT-404")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.create("RPT-404", "XLSX", null, null, 1L));

        assertEquals(ErpErrorCode.REPORT_NOT_FOUND, exception.getCode());
        verify(taskRepository, never()).insert(any(ReportExportTask.class));
    }

    @Test
    @DisplayName("导出格式非法拒绝创建")
    void shouldRejectInvalidFormat() {
        when(reportRepository.findDefinitionByNo("RPT-001"))
                .thenReturn(Optional.of(definition("RPT-001")));

        BizException exception = assertThrows(BizException.class,
                () -> service.create("RPT-001", "CSV", null, null, 1L));

        assertEquals(ErpErrorCode.ANALYTICS_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("任务未完成时拒绝下载")
    void shouldRejectDownloadBeforeSuccess() {
        when(taskRepository.findByTaskNo("RPTEXP-1")).thenReturn(Optional.of(task(ReportExportStatus.RUNNING)));

        BizException exception = assertThrows(BizException.class,
                () -> service.download("RPTEXP-1"));

        assertEquals(ErpErrorCode.REPORT_EXPORT_TASK_NOT_READY, exception.getCode());
    }

    @Test
    @DisplayName("失败任务下载抛导出失败并携带原因")
    void shouldRejectDownloadFailedTask() {
        ReportExportTask task = task(ReportExportStatus.FAILED);
        task.setErrorMessage("渲染失败");
        when(taskRepository.findByTaskNo("RPTEXP-1")).thenReturn(Optional.of(task));

        BizException exception = assertThrows(BizException.class,
                () -> service.download("RPTEXP-1"));

        assertEquals(ErpErrorCode.REPORT_EXPORT_FAILED, exception.getCode());
        assertEquals("渲染失败", exception.getMessage());
    }

    @Test
    @DisplayName("成功任务下载委托文件端口返回字节流")
    void shouldDownloadSuccessTask() {
        ReportExportTask task = task(ReportExportStatus.SUCCESS);
        task.setFileId(8L);
        task.setFileName("RPTEXP-1.xlsx");
        task.setFormat(ReportExportFormat.XLSX);
        when(taskRepository.findByTaskNo("RPTEXP-1")).thenReturn(Optional.of(task));
        byte[] bytes = new byte[] {1, 2, 3};
        when(fileStorePort.download(8L)).thenReturn(bytes);

        ReportExportAppService.ExportDownload payload = service.download("RPTEXP-1");

        assertArrayEquals(bytes, payload.content());
        assertEquals("RPTEXP-1.xlsx", payload.fileName());
        assertEquals(ReportExportFormat.XLSX.getContentType(), payload.contentType());
    }

    @Test
    @DisplayName("查询不存在的任务返回 404")
    void shouldRejectMissingTask() {
        when(taskRepository.findByTaskNo("RPTEXP-404")).thenReturn(Optional.empty());

        BizException exception = assertThrows(BizException.class,
                () -> service.get("RPTEXP-404"));

        assertEquals(ErpErrorCode.REPORT_EXPORT_TASK_NOT_FOUND, exception.getCode());
        assertNotNull(exception.getMessage());
    }

    @Test
    @DisplayName("导出任务分页返回视图列表")
    void shouldPageTasks() {
        when(taskRepository.countTasks(any())).thenReturn(1L);
        when(taskRepository.pageTasks(any())).thenReturn(List.of(task(ReportExportStatus.SUCCESS)));

        PageResult<ReportExportTaskView> page = service.pageTasks(new AnalyticsQuery());

        assertEquals(1L, page.getTotal());
        assertEquals(1, page.getRecords().size());
        assertEquals("RPTEXP-1", page.getRecords().get(0).getTaskNo());
    }

    @Test
    @DisplayName("重试失败任务按原参数创建新任务")
    void shouldRetryFailedTask() {
        when(taskRepository.findByTaskNo("RPTEXP-1"))
                .thenReturn(Optional.of(task(ReportExportStatus.FAILED)));
        when(reportRepository.findDefinitionByNo("RPT-001"))
                .thenReturn(Optional.of(definition("RPT-001")));
        when(taskRepository.countByPrefix(any())).thenReturn(0L);

        ReportExportTaskView view = service.retry("RPTEXP-1");

        assertTrue(view.getTaskNo().endsWith("-0001"));
        assertEquals(ReportExportStatus.PENDING.name(), view.getStatus());
        assertEquals("RPT-001", view.getReportNo());
        verify(taskRepository).insert(any(ReportExportTask.class));
        verify(eventPublisher).publishEvent(any(ReportExportTaskCreatedEvent.class));
    }

    @Test
    @DisplayName("非失败任务不允许重试")
    void shouldRejectRetryNonFailedTask() {
        when(taskRepository.findByTaskNo("RPTEXP-1"))
                .thenReturn(Optional.of(task(ReportExportStatus.SUCCESS)));

        BizException exception = assertThrows(BizException.class,
                () -> service.retry("RPTEXP-1"));

        assertEquals(ErpErrorCode.REPORT_EXPORT_TASK_STATE_INVALID, exception.getCode());
        verify(taskRepository, never()).insert(any(ReportExportTask.class));
    }

    /**
     * 构造报表定义。
     *
     * @param reportNo 编号
     * @return 定义
     */
    private ReportDefinition definition(String reportNo) {
        ReportDefinition definition = new ReportDefinition();
        definition.setId(1L);
        definition.setReportNo(reportNo);
        definition.setReportName("销售分析");
        return definition;
    }

    /**
     * 构造导出任务。
     *
     * @param status 状态
     * @return 任务
     */
    private ReportExportTask task(ReportExportStatus status) {
        ReportExportTask task = new ReportExportTask();
        task.setId(1L);
        task.setTaskNo("RPTEXP-1");
        task.setReportNo("RPT-001");
        task.setFormat(ReportExportFormat.XLSX);
        task.setStatus(status);
        return task;
    }
}
