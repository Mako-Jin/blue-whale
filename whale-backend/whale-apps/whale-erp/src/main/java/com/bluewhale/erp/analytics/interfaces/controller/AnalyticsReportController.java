package com.bluewhale.erp.analytics.interfaces.controller;

import com.bluewhale.auth.sdk.annotation.RequirePermission;
import com.bluewhale.common.audit.annotation.AuditLog;
import com.bluewhale.common.audit.enums.OperateType;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.core.result.Result;
import com.bluewhale.erp.analytics.application.command.ReportDefinitionSaveCommand;
import com.bluewhale.erp.analytics.application.command.ReportScheduleSaveCommand;
import com.bluewhale.erp.analytics.application.service.ReportAppService;
import com.bluewhale.erp.analytics.application.service.ReportExportAppService;
import com.bluewhale.erp.analytics.application.service.ReportNotificationQueueService;
import com.bluewhale.erp.analytics.application.view.CubeResultView;
import com.bluewhale.erp.analytics.application.view.ReportDefinitionView;
import com.bluewhale.erp.analytics.application.view.ReportExportTaskView;
import com.bluewhale.erp.analytics.application.view.ReportNotifyTaskView;
import com.bluewhale.erp.analytics.application.view.ReportScheduleView;
import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;
import com.bluewhale.erp.interfaces.support.ErpUserContext;
import com.bluewhale.erp.interfaces.support.PageParams;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

/**
 * 报表中心接口：定义、计划、执行与导出。
 *
 * @author BlueWhale
 */
@RestController
@RequestMapping(path = "/erp/v{version}/bi/report", version = "1")
@RequiredArgsConstructor
public class AnalyticsReportController {

    private final ReportAppService reportAppService;

    private final ReportExportAppService reportExportAppService;

    private final ReportNotificationQueueService reportNotificationQueueService;

    /**
     * 报表定义分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 分页结果
     */
    @GetMapping("/definition/page")
    @RequirePermission("sys:erp:bi:report:list")
    public Result<PageResult<ReportDefinitionView>> pageDefinitions(
            @ModelAttribute AnalyticsQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(reportAppService.pageDefinitions(query));
    }

    /**
     * 新增报表定义。
     *
     * @param command 保存命令
     * @return 报表定义
     */
    @PostMapping("/definition")
    @RequirePermission("sys:erp:bi:report:save")
    @AuditLog(operation = "新增报表定义", targetType = "erp_bi_report_def", type = OperateType.CREATE)
    public Result<ReportDefinitionView> createDefinition(@RequestBody ReportDefinitionSaveCommand command) {
        return Result.ok(reportAppService.createDefinition(command));
    }

    /**
     * 编辑报表定义。
     *
     * @param reportNo 报表编号
     * @param command 保存命令
     * @return 报表定义
     */
    @PutMapping("/definition/{reportNo}")
    @RequirePermission("sys:erp:bi:report:save")
    @AuditLog(operation = "编辑报表定义", targetType = "erp_bi_report_def", type = OperateType.UPDATE)
    public Result<ReportDefinitionView> updateDefinition(@PathVariable String reportNo,
                                                         @RequestBody ReportDefinitionSaveCommand command) {
        return Result.ok(reportAppService.updateDefinition(reportNo, command));
    }

    /**
     * 执行报表。
     *
     * @param reportNo 报表编号
     * @param from 日期起
     * @param to 日期止
     * @return 分析结果
     */
    @PostMapping("/{reportNo}/execute")
    @RequirePermission("sys:erp:bi:report:execute")
    public Result<CubeResultView> execute(
            @PathVariable String reportNo,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate from,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate to) {
        return Result.ok(reportAppService.execute(reportNo, from, to));
    }

    /**
     * 导出报表 CSV（权限码控制）。
     *
     * @param reportNo 报表编号
     * @param from 日期起
     * @param to 日期止
     * @return CSV 文本
     */
    @GetMapping("/{reportNo}/export")
    @RequirePermission("sys:erp:bi:report:export")
    @AuditLog(operation = "导出报表", targetType = "erp_bi_report_def", type = OperateType.EXPORT)
    public Result<String> export(
            @PathVariable String reportNo,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate from,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate to) {
        return Result.ok(reportAppService.exportCsv(reportNo, from, to));
    }

    /**
     * 导出报表 Excel（xlsx 附件流，权限码控制）。
     *
     * @param reportNo 报表编号
     * @param from 日期起
     * @param to 日期止
     * @return xlsx 附件
     */
    @GetMapping("/{reportNo}/export/xlsx")
    @RequirePermission("sys:erp:bi:report:export")
    @AuditLog(operation = "导出报表 Excel", targetType = "erp_bi_report_def", type = OperateType.EXPORT)
    public ResponseEntity<byte[]> exportXlsx(
            @PathVariable String reportNo,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate from,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate to) {
        byte[] body = reportAppService.exportXlsx(reportNo, from, to);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(reportNo + ".xlsx", StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(body);
    }

    /**
     * 导出报表 PDF（附件流，权限码控制）。
     *
     * @param reportNo 报表编号
     * @param from 日期起
     * @param to 日期止
     * @return PDF 附件
     */
    @GetMapping("/{reportNo}/export/pdf")
    @RequirePermission("sys:erp:bi:report:export")
    @AuditLog(operation = "导出报表 PDF", targetType = "erp_bi_report_def", type = OperateType.EXPORT)
    public ResponseEntity<byte[]> exportPdf(
            @PathVariable String reportNo,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate from,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate to) {
        byte[] body = reportAppService.exportPdf(reportNo, from, to);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(reportNo + ".pdf", StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.APPLICATION_PDF)
                .body(body);
    }

    /**
     * 报表计划分页。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 分页结果
     */
    @GetMapping("/schedule/page")
    @RequirePermission("sys:erp:bi:report:list")
    public Result<PageResult<ReportScheduleView>> pageSchedules(
            @ModelAttribute AnalyticsQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(reportAppService.pageSchedules(query));
    }

    /**
     * 新增报表计划。
     *
     * @param command 保存命令
     * @return 报表计划
     */
    @PostMapping("/schedule")
    @RequirePermission("sys:erp:bi:report:save")
    @AuditLog(operation = "新增报表计划", targetType = "erp_bi_report_schedule", type = OperateType.CREATE)
    public Result<ReportScheduleView> createSchedule(@RequestBody ReportScheduleSaveCommand command) {
        return Result.ok(reportAppService.createSchedule(command));
    }

    /**
     * 编辑报表计划。
     *
     * @param scheduleNo 计划编号
     * @param command 保存命令
     * @return 报表计划
     */
    @PutMapping("/schedule/{scheduleNo}")
    @RequirePermission("sys:erp:bi:report:save")
    @AuditLog(operation = "编辑报表计划", targetType = "erp_bi_report_schedule", type = OperateType.UPDATE)
    public Result<ReportScheduleView> updateSchedule(@PathVariable String scheduleNo,
                                                     @RequestBody ReportScheduleSaveCommand command) {
        return Result.ok(reportAppService.updateSchedule(scheduleNo, command));
    }

    /**
     * 手动执行一次报表计划。
     *
     * @param scheduleNo 计划编号
     * @return 报表计划
     */
    @PostMapping("/schedule/{scheduleNo}/run")
    @RequirePermission("sys:erp:bi:report:run")
    @AuditLog(operation = "执行报表计划", targetType = "erp_bi_report_schedule", type = OperateType.UPDATE)
    public Result<ReportScheduleView> runSchedule(@PathVariable String scheduleNo) {
        return Result.ok(reportAppService.runSchedule(scheduleNo));
    }

    /**
     * 创建报表异步导出任务（大数据量导出：先返回任务，轮询后下载）。
     *
     * @param reportNo 报表编号
     * @param format   导出格式（XLSX / PDF，默认 XLSX）
     * @param from     日期起
     * @param to       日期止
     * @param request  当前请求（取发起人）
     * @return 导出任务
     */
    @PostMapping("/{reportNo}/export/async")
    @RequirePermission("sys:erp:bi:report:export")
    @AuditLog(operation = "创建报表异步导出", targetType = "erp_bi_report_export_task", type = OperateType.EXPORT)
    public Result<ReportExportTaskView> createExportTask(
            @PathVariable String reportNo,
            @RequestParam(value = "format", required = false, defaultValue = "XLSX") String format,
            @RequestParam(value = "from", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate from,
            @RequestParam(value = "to", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate to,
            HttpServletRequest request) {
        return Result.ok(reportExportAppService.create(reportNo, format, from, to,
                ErpUserContext.userId(request)));
    }

    /**
     * 查询报表异步导出任务状态。
     *
     * @param taskNo 任务编号
     * @return 导出任务
     */
    @GetMapping("/export/task/{taskNo}")
    @RequirePermission("sys:erp:bi:report:export")
    public Result<ReportExportTaskView> getExportTask(@PathVariable String taskNo) {
        return Result.ok(reportExportAppService.get(taskNo));
    }

    /**
     * 分页查询报表异步导出任务。
     *
     * @param query 查询条件
     * @param current 后端风格页码
     * @param pageNum 前端风格页码
     * @param size 后端风格条数
     * @param pageSize 前端风格条数
     * @return 分页结果
     */
    @GetMapping("/export/task/page")
    @RequirePermission("sys:erp:bi:report:export")
    public Result<PageResult<ReportExportTaskView>> pageExportTasks(
            @ModelAttribute AnalyticsQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(reportExportAppService.pageTasks(query));
    }

    /**
     * 重试失败的报表异步导出任务（按原参数创建新任务）。
     *
     * @param taskNo 任务编号
     * @return 新导出任务
     */
    @PostMapping("/export/task/{taskNo}/retry")
    @RequirePermission("sys:erp:bi:report:export")
    @AuditLog(operation = "重试报表异步导出", targetType = "erp_bi_report_export_task", type = OperateType.UPDATE)
    public Result<ReportExportTaskView> retryExportTask(@PathVariable String taskNo) {
        return Result.ok(reportExportAppService.retry(taskNo));
    }

    /**
     * 下载报表异步导出文件（成功后经本服务代理流式回传）。
     *
     * @param taskNo 任务编号
     * @return 导出文件附件
     */
    @GetMapping("/export/task/{taskNo}/download")
    @RequirePermission("sys:erp:bi:report:export")
    @AuditLog(operation = "下载报表异步导出", targetType = "erp_bi_report_export_task", type = OperateType.EXPORT)
    public ResponseEntity<byte[]> downloadExportTask(@PathVariable String taskNo) {
        ReportExportAppService.ExportDownload payload = reportExportAppService.download(taskNo);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(payload.fileName(), StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.parseMediaType(payload.contentType()))
                .body(payload.content());
    }

    /**
     * 分页查询报表计划通知任务（运维查看投递失败/重试中的通知）。
     *
     * @param query    查询条件（status / keyword）
     * @param current  后端风格页码
     * @param pageNum  前端风格页码
     * @param size     后端风格条数
     * @param pageSize 前端风格条数
     * @return 分页结果
     */
    @GetMapping("/notify/task/page")
    @RequirePermission("sys:erp:bi:report:export")
    public Result<PageResult<ReportNotifyTaskView>> pageNotifyTasks(
            @ModelAttribute AnalyticsQuery query,
            @RequestParam(value = "current", required = false) Long current,
            @RequestParam(value = "pageNum", required = false) Long pageNum,
            @RequestParam(value = "size", required = false) Long size,
            @RequestParam(value = "pageSize", required = false) Long pageSize) {
        query.setCurrent(PageParams.current(current, pageNum));
        query.setSize(PageParams.size(size, pageSize));
        return Result.ok(reportNotificationQueueService.page(query));
    }

    /**
     * 人工重投失败的通知任务（重置重试次数后立即尝试一次）。
     *
     * @param id 任务主键
     * @return 重投后的任务
     */
    @PostMapping("/notify/task/{id}/retry")
    @RequirePermission("sys:erp:bi:report:export")
    @AuditLog(operation = "重投报表计划通知", targetType = "erp_bi_report_notify_task", type = OperateType.UPDATE)
    public Result<ReportNotifyTaskView> retryNotifyTask(@PathVariable Long id) {
        return Result.ok(reportNotificationQueueService.retry(id));
    }
}
