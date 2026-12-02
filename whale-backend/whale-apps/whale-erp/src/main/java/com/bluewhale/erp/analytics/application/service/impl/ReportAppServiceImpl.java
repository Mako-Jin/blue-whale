package com.bluewhale.erp.analytics.application.service.impl;

import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.erp.analytics.application.command.ReportDefinitionSaveCommand;
import com.bluewhale.erp.analytics.application.command.ReportScheduleSaveCommand;
import com.bluewhale.erp.analytics.application.event.ReportScheduleExecutedEvent;
import com.bluewhale.erp.analytics.application.port.ReportPdfWriter;
import com.bluewhale.erp.analytics.application.port.ReportXlsxWriter;
import com.bluewhale.erp.analytics.application.service.AnalyticsAppService;
import com.bluewhale.erp.analytics.application.service.ReportAppService;
import com.bluewhale.erp.analytics.application.view.CubeResultView;
import com.bluewhale.erp.analytics.application.view.CubeRowView;
import com.bluewhale.erp.analytics.application.view.ReportDefinitionView;
import com.bluewhale.erp.analytics.application.view.ReportScheduleView;
import com.bluewhale.erp.analytics.domain.model.AnalyticsQuery;
import com.bluewhale.erp.analytics.domain.model.AnalyticsStatus;
import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;
import com.bluewhale.erp.analytics.domain.repository.ReportRepository;
import com.bluewhale.erp.common.ErpErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 报表中心应用服务实现。
 *
 * @author BlueWhale
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class ReportAppServiceImpl implements ReportAppService {

    private final ReportRepository reportRepository;

    private final AnalyticsAppService analyticsAppService;

    private final ApplicationEventPublisher eventPublisher;

    private final ReportXlsxWriter reportXlsxWriter;

    private final ReportPdfWriter reportPdfWriter;

    @Override
    public PageResult<ReportDefinitionView> pageDefinitions(AnalyticsQuery query) {
        long total = reportRepository.countDefinitions(query);
        List<ReportDefinitionView> records = reportRepository.pageDefinitions(query).stream()
                .map(this::toDefinitionView).toList();
        return PageResult.of(records, total, query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional
    public ReportDefinitionView createDefinition(ReportDefinitionSaveCommand command) {
        if (reportRepository.findDefinitionByNo(command.getReportNo()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_NO_CONFLICT, "报表编号已存在");
        }
        ReportDefinition definition = toDefinition(command);
        definition.validateForCreate();
        reportRepository.insertDefinition(definition);
        return toDefinitionView(definition);
    }

    @Override
    @Transactional
    public ReportDefinitionView updateDefinition(String reportNo, ReportDefinitionSaveCommand command) {
        ReportDefinition definition = reportRepository.findDefinitionByNo(reportNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.REPORT_NOT_FOUND));
        definition.setReportName(command.getReportName());
        definition.setReportType(command.getReportType());
        definition.setDimensionType(command.getDimensionType());
        definition.setMetricType(command.getMetricType());
        definition.setFilterJson(command.getFilterJson());
        definition.setStatus(command.getStatus());
        definition.setRemark(command.getRemark());
        if (command.getOwner() != null) {
            definition.setOwner(command.getOwner());
        }
        definition.validateForCreate();
        reportRepository.updateDefinition(definition);
        return toDefinitionView(definition);
    }

    @Override
    public PageResult<ReportScheduleView> pageSchedules(AnalyticsQuery query) {
        long total = reportRepository.countSchedules(query);
        List<ReportScheduleView> records = reportRepository.pageSchedules(query).stream()
                .map(this::toScheduleView).toList();
        return PageResult.of(records, total, query.getCurrent(), query.getSize());
    }

    @Override
    @Transactional
    public ReportScheduleView createSchedule(ReportScheduleSaveCommand command) {
        if (reportRepository.findScheduleByNo(command.getScheduleNo()).isPresent()) {
            throw ErpErrorCode.exception(ErpErrorCode.SCHEDULE_NO_CONFLICT, "报表计划编号已存在");
        }
        ensureReportExists(command.getReportNo());
        ReportSchedule schedule = toSchedule(command);
        schedule.validateForCreate();
        schedule.setNextRunTime(calculateNextRunTime(schedule));
        reportRepository.insertSchedule(schedule);
        return toScheduleView(schedule);
    }

    @Override
    @Transactional
    public ReportScheduleView updateSchedule(String scheduleNo, ReportScheduleSaveCommand command) {
        ReportSchedule schedule = reportRepository.findScheduleByNo(scheduleNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.REPORT_SCHEDULE_NOT_FOUND));
        schedule.setReportNo(command.getReportNo());
        schedule.setScheduleName(command.getScheduleName());
        schedule.setCronExpression(command.getCronExpression());
        schedule.setChannel(command.getChannel());
        schedule.setRecipients(command.getRecipients());
        schedule.setStatus(command.getStatus());
        schedule.setRemark(command.getRemark());
        ensureReportExists(command.getReportNo());
        schedule.validateForCreate();
        schedule.setNextRunTime(calculateNextRunTime(schedule));
        reportRepository.updateSchedule(schedule);
        return toScheduleView(schedule);
    }

    @Override
    public CubeResultView execute(String reportNo, LocalDate from, LocalDate to) {
        ReportDefinition definition = reportRepository.findDefinitionByNo(reportNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.REPORT_NOT_FOUND));
        AnalyticsQuery query = new AnalyticsQuery();
        query.setDimensionType(definition.getDimensionType());
        query.setMetricType(definition.getMetricType());
        query.setFromDate(from);
        query.setToDate(to);
        return analyticsAppService.cube(query);
    }

    @Override
    public String exportCsv(String reportNo, LocalDate from, LocalDate to) {
        CubeResultView result = execute(reportNo, from, to);
        StringBuilder csv = new StringBuilder("\uFEFF维度键,维度名称,指标,指标值,订单数\r\n");
        for (CubeRowView row : result.getRows()) {
            csv.append(csvCell(row.getDimensionKey())).append(',')
                    .append(csvCell(row.getDimensionName())).append(',')
                    .append(result.getMetricType()).append(',')
                    .append(row.getMetricValue() == null ? BigDecimal.ZERO : row.getMetricValue()).append(',')
                    .append(row.getOrderCount()).append("\r\n");
        }
        return csv.toString();
    }

    @Override
    public byte[] exportXlsx(String reportNo, LocalDate from, LocalDate to) {
        return reportXlsxWriter.writeXlsx(execute(reportNo, from, to));
    }

    @Override
    public byte[] exportPdf(String reportNo, LocalDate from, LocalDate to) {
        return reportPdfWriter.writePdf(execute(reportNo, from, to));
    }

    @Override
    @Transactional
    public ReportScheduleView runSchedule(String scheduleNo) {
        ReportSchedule schedule = reportRepository.findScheduleByNo(scheduleNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.REPORT_SCHEDULE_NOT_FOUND));
        ReportDefinition report = requireReport(schedule.getReportNo());
        LocalDateTime now = LocalDateTime.now();
        schedule.markRun(now, nextRunTime(schedule.getCronExpression(), now));
        reportRepository.updateSchedule(schedule);
        eventPublisher.publishEvent(new ReportScheduleExecutedEvent(schedule, report, now));
        return toScheduleView(schedule);
    }

    @Override
    public int runDueSchedules() {
        int executed = 0;
        for (ReportSchedule schedule : reportRepository.listDueSchedules(LocalDateTime.now())) {
            try {
                ReportDefinition report = requireReport(schedule.getReportNo());
                LocalDateTime now = LocalDateTime.now();
                schedule.markRun(now, nextRunTime(schedule.getCronExpression(), now));
                reportRepository.updateSchedule(schedule);
                eventPublisher.publishEvent(new ReportScheduleExecutedEvent(schedule, report, now));
                executed++;
            } catch (RuntimeException exception) {
                log.warn("报表计划 {} 自动执行失败：{}", schedule.getScheduleNo(), exception.getMessage());
            }
        }
        return executed;
    }

    /**
     * 按计划状态计算下次执行时间：启用时按 Cron 计算，停用时清空。
     *
     * @param schedule 计划
     * @return 下次执行时间；停用返回 {@code null}
     */
    private LocalDateTime calculateNextRunTime(ReportSchedule schedule) {
        CronExpression cron = parseCron(schedule.getCronExpression());
        if (!AnalyticsStatus.ENABLED.equals(schedule.getStatus())) {
            return null;
        }
        return requireNext(cron, LocalDateTime.now(), schedule.getCronExpression());
    }

    /**
     * 解析并计算下一次执行时间（同时校验 Cron 合法性）。
     *
     * @param cronExpression Cron 表达式
     * @param after          基准时间
     * @return 下次执行时间
     */
    private LocalDateTime nextRunTime(String cronExpression, LocalDateTime after) {
        return requireNext(parseCron(cronExpression), after, cronExpression);
    }

    /**
     * 解析 Cron 表达式，非法时抛出参数错误。
     *
     * <p>前端与既有数据使用 5 段 Unix Cron（分 时 日 月 周），Spring 解析器要求 6 段
     * （秒 分 时 日 月 周），此处对 5 段自动补秒位 {@code 0}。</p>
     *
     * @param cronExpression Cron 表达式
     * @return 解析结果
     */
    private CronExpression parseCron(String cronExpression) {
        if (cronExpression == null || cronExpression.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.ANALYTICS_INVALID, "Cron 表达式不能为空");
        }
        String expression = cronExpression.trim();
        String normalized = expression.split("\\s+").length == 5 ? "0 " + expression : expression;
        try {
            return CronExpression.parse(normalized);
        } catch (IllegalArgumentException exception) {
            throw ErpErrorCode.exception(ErpErrorCode.ANALYTICS_INVALID,
                    "Cron 表达式非法：" + cronExpression);
        }
    }

    /**
     * 取下一次执行时间，无后续时间时抛出参数错误。
     *
     * @param cron           已解析的 Cron
     * @param after          基准时间
     * @param cronExpression 原始表达式（用于错误提示）
     * @return 下次执行时间
     */
    private LocalDateTime requireNext(CronExpression cron, LocalDateTime after, String cronExpression) {
        LocalDateTime next = cron.next(after);
        if (next == null) {
            throw ErpErrorCode.exception(ErpErrorCode.ANALYTICS_INVALID,
                    "Cron 表达式无后续执行时间：" + cronExpression);
        }
        return next;
    }

    /**
     * 取计划引用的报表定义。
     *
     * @param reportNo 报表编号
     * @return 报表定义
     */
    private ReportDefinition requireReport(String reportNo) {
        return reportRepository.findDefinitionByNo(reportNo)
                .orElseThrow(() -> ErpErrorCode.exception(ErpErrorCode.REPORT_NOT_FOUND, "引用的报表不存在"));
    }

    /**
     * 校验报表存在。
     *
     * @param reportNo 报表编号
     */
    private void ensureReportExists(String reportNo) {
        requireReport(reportNo);
    }

    /**
     * CSV 单元格转义。
     *
     * @param value 原值
     * @return 转义值
     */
    private String csvCell(String value) {
        if (value == null) {
            return "";
        }
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    /**
     * 命令转领域定义。
     *
     * @param command 命令
     * @return 定义
     */
    private ReportDefinition toDefinition(ReportDefinitionSaveCommand command) {
        ReportDefinition definition = new ReportDefinition();
        definition.setReportNo(command.getReportNo());
        definition.setReportName(command.getReportName());
        definition.setReportType(command.getReportType());
        definition.setDimensionType(command.getDimensionType());
        definition.setMetricType(command.getMetricType());
        definition.setFilterJson(command.getFilterJson());
        definition.setStatus(command.getStatus());
        definition.setOwner(command.getOwner());
        definition.setRemark(command.getRemark());
        return definition;
    }

    /**
     * 命令转领域计划。
     *
     * @param command 命令
     * @return 计划
     */
    private ReportSchedule toSchedule(ReportScheduleSaveCommand command) {
        ReportSchedule schedule = new ReportSchedule();
        schedule.setScheduleNo(command.getScheduleNo());
        schedule.setReportNo(command.getReportNo());
        schedule.setScheduleName(command.getScheduleName());
        schedule.setCronExpression(command.getCronExpression());
        schedule.setChannel(command.getChannel());
        schedule.setRecipients(command.getRecipients());
        schedule.setStatus(command.getStatus());
        schedule.setRemark(command.getRemark());
        return schedule;
    }

    /**
     * 定义转视图。
     *
     * @param definition 定义
     * @return 视图
     */
    private ReportDefinitionView toDefinitionView(ReportDefinition definition) {
        ReportDefinitionView view = new ReportDefinitionView();
        view.setReportNo(definition.getReportNo());
        view.setReportName(definition.getReportName());
        view.setReportType(definition.getReportType());
        view.setDimensionType(definition.getDimensionType());
        view.setMetricType(definition.getMetricType());
        view.setFilterJson(definition.getFilterJson());
        view.setStatus(definition.getStatus());
        view.setOwner(definition.getOwner());
        view.setRemark(definition.getRemark());
        return view;
    }

    /**
     * 计划转视图。
     *
     * @param schedule 计划
     * @return 视图
     */
    private ReportScheduleView toScheduleView(ReportSchedule schedule) {
        ReportScheduleView view = new ReportScheduleView();
        view.setScheduleNo(schedule.getScheduleNo());
        view.setReportNo(schedule.getReportNo());
        view.setScheduleName(schedule.getScheduleName());
        view.setCronExpression(schedule.getCronExpression());
        view.setChannel(schedule.getChannel());
        view.setRecipients(schedule.getRecipients());
        view.setLastRunTime(schedule.getLastRunTime());
        view.setNextRunTime(schedule.getNextRunTime());
        view.setStatus(schedule.getStatus());
        view.setRemark(schedule.getRemark());
        return view;
    }
}
