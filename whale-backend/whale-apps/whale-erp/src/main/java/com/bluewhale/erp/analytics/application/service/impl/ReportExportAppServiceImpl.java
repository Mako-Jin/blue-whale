package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.erp.analytics.application.event.ReportExportTaskCreatedEvent;
import com.bluewhale.erp.analytics.application.port.ReportFileStorePort;
import com.bluewhale.erp.analytics.application.service.ReportExportAppService;
import com.bluewhale.erp.analytics.application.view.ReportExportTaskView;
import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;
import com.bluewhale.erp.analytics.domain.model.ReportExportFormat;
import com.bluewhale.erp.analytics.domain.model.ReportExportStatus;
import com.bluewhale.erp.analytics.domain.model.ReportExportTask;
import com.bluewhale.erp.analytics.domain.repository.ReportExportTaskRepository;
import com.bluewhale.erp.analytics.domain.repository.ReportRepository;
import com.bluewhale.erp.common.ErpErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * 报表异步导出应用服务实现。
 *
 * <p>创建任务只落库并发事件，不执行导出；导出在事务提交后由独立线程池执行
 * （{@link ReportExportTaskWorker}），生成文件上传 whale-file 后回写文件引用。</p>
 *
 * @author BlueWhale
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class ReportExportAppServiceImpl implements ReportExportAppService {

    /** 任务编号前缀 */
    private static final String TASK_NO_PREFIX = "RPTEXP-";

    /** 任务编号日期段格式 */
    private static final DateTimeFormatter TASK_DATE_FORMAT = DateTimeFormatter.BASIC_ISO_DATE;

    private final ReportExportTaskRepository reportExportTaskRepository;

    private final ReportRepository reportRepository;

    private final ReportFileStorePort reportFileStorePort;

    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public ReportExportTaskView create(String reportNo, String format, LocalDate from, LocalDate to,
                                       Long requestedBy) {
        reportRepository.findDefinitionByNo(reportNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.REPORT_NOT_FOUND));
        ReportExportFormat exportFormat = ReportExportFormat.from(format);
        String prefix = TASK_NO_PREFIX + LocalDate.now().format(TASK_DATE_FORMAT) + "-";
        long sequence = reportExportTaskRepository.countByPrefix(prefix) + 1;
        ReportExportTask task = new ReportExportTask();
        task.setTaskNo(prefix + String.format(Locale.ROOT, "%04d", sequence));
        task.setReportNo(reportNo);
        task.setFormat(exportFormat);
        task.setFromDate(from);
        task.setToDate(to);
        task.setStatus(ReportExportStatus.PENDING);
        task.setRequestedBy(requestedBy);
        reportExportTaskRepository.insert(task);
        Long tenantId = TenantContext.get();
        eventPublisher.publishEvent(new ReportExportTaskCreatedEvent(task.getTaskNo(),
                tenantId == null ? TenantContext.DEFAULT_TENANT_ID : tenantId, requestedBy));
        log.info("[ERP] 报表异步导出任务已创建: taskNo={}, reportNo={}, format={}",
                task.getTaskNo(), reportNo, exportFormat);
        return toView(task);
    }

    @Override
    public ReportExportTaskView get(String taskNo) {
        return toView(requireTask(taskNo));
    }

    @Override
    public PageResult<ReportExportTaskView> pageTasks(AnalyticsQuery query) {
        long total = reportExportTaskRepository.countTasks(query);
        return PageResult.of(reportExportTaskRepository.pageTasks(query).stream()
                .map(this::toView).toList(), total, query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional
    public ReportExportTaskView retry(String taskNo) {
        ReportExportTask failed = requireTask(taskNo);
        if (failed.getStatus() != ReportExportStatus.FAILED) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_TASK_STATE_INVALID,
                    "仅失败的导出任务可重试");
        }
        return create(failed.getReportNo(), failed.getFormat().name(),
                failed.getFromDate(), failed.getToDate(), failed.getRequestedBy());
    }

    @Override
    public ExportDownload download(String taskNo) {
        ReportExportTask task = requireTask(taskNo);
        if (task.getStatus() == ReportExportStatus.FAILED) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED,
                    task.getErrorMessage() == null ? ErpErrorCode.messageOf(ErpErrorCode.REPORT_EXPORT_FAILED)
                            : task.getErrorMessage());
        }
        if (task.getStatus() != ReportExportStatus.SUCCESS) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_TASK_NOT_READY);
        }
        if (task.getFileId() == null) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "导出文件缺失，请重新导出");
        }
        byte[] content = reportFileStorePort.download(task.getFileId());
        if (content == null || content.length == 0) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "导出文件为空，请重新导出");
        }
        String fileName = task.getFileName() == null
                ? task.getTaskNo() + "." + task.getFormat().getExtension()
                : task.getFileName();
        return new ExportDownload(content, fileName, task.getFormat().getContentType());
    }

    /**
     * 按任务编号取任务，缺失抛 404。
     *
     * @param taskNo 任务编号
     * @return 导出任务
     */
    private ReportExportTask requireTask(String taskNo) {
        return reportExportTaskRepository.findByTaskNo(taskNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_TASK_NOT_FOUND));
    }

    /**
     * 领域模型转视图。
     *
     * @param task 导出任务
     * @return 视图
     */
    private ReportExportTaskView toView(ReportExportTask task) {
        ReportExportTaskView view = new ReportExportTaskView();
        view.setTaskNo(task.getTaskNo());
        view.setReportNo(task.getReportNo());
        view.setFormat(task.getFormat() == null ? null : task.getFormat().name());
        view.setFromDate(task.getFromDate());
        view.setToDate(task.getToDate());
        view.setStatus(task.getStatus() == null ? null : task.getStatus().name());
        view.setRowCount(task.getRowCount());
        view.setFileName(task.getFileName());
        view.setFileSize(task.getFileSize());
        view.setErrorMessage(task.getErrorMessage());
        view.setRequestedBy(task.getRequestedBy());
        view.setStartedAt(task.getStartedAt());
        view.setFinishedAt(task.getFinishedAt());
        view.setCreateTime(task.getCreateTime());
        return view;
    }
}
