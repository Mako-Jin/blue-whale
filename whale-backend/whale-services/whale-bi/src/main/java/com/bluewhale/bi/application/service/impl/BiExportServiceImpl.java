package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.ExportCommand;
import com.bluewhale.bi.application.service.BiChartService;
import com.bluewhale.bi.application.service.BiExportService;
import com.bluewhale.bi.application.view.ChartColumnView;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.ChartView;
import com.bluewhale.bi.application.view.ExportFileView;
import com.bluewhale.bi.application.view.ExportTaskView;
import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.export.BiCsvBuilder;
import com.bluewhale.bi.domain.export.BiXlsxBuilder;
import com.bluewhale.bi.domain.integration.BiFilePort;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiExportTask;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.query.BiQuerySources;
import com.bluewhale.bi.domain.repository.BiDatasetFieldRepository;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.domain.repository.BiExportTaskRepository;
import com.bluewhale.bi.domain.scope.BiScopeFilter;
import com.bluewhale.bi.domain.sql.BiSqlGuard;
import com.bluewhale.bi.domain.extract.BiExtractNames;
import com.bluewhale.bi.application.support.BiQueryRouter;
import com.bluewhale.bi.application.support.BiScopeSupport;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * BI 导出用例实现。
 *
 * <p><b>口径</b>：图表导出复用图表取数（含预聚合命中与图表过滤/聚合），数据集导出直接查
 * 数据集派生表并强制租户条件；两条链路都受 {@code whale.bi.query.max-rows} 限制，
 * 超出即截断并在任务上记录实际行数。</p>
 *
 * <p><b>安全</b>：CSV 统一做公式注入防护，敏感字段整列输出 {@code ***}；文件经 whale-file
 * 内网上传，本服务只保存 {@code fileId}，下载时再代理取回。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
public class BiExportServiceImpl implements BiExportService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 100;

    /** 支持格式：CSV */
    private static final String FORMAT_CSV = "CSV";

    /** 支持格式：XLSX */
    private static final String FORMAT_XLSX = "XLSX";

    /** 文件名时间戳 */
    private static final DateTimeFormatter TIMESTAMP = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    /** 错误信息入库长度上限 */
    private static final int MAX_ERROR_LENGTH = 900;

    /** 文件名非法字符 */
    private static final String ILLEGAL_FILE_CHARS = "[^A-Za-z0-9_-]";

    private final BiExportTaskRepository repository;

    private final BiChartService chartService;

    private final BiDatasetRepository datasetRepository;

    private final BiDatasetFieldRepository fieldRepository;

    private final BiDatasourceRepository datasourceRepository;

    private final BiQueryRouter queryRouter;

    private final BiScopeSupport scopeSupport;

    private final BiFilePort filePort;

    private final BiProperties properties;

    private final ThreadPoolTaskExecutor executor;

    /**
     * 构造导出用例。
     *
     * @param repository 导出任务仓储
     * @param chartService 图表用例
     * @param datasetRepository 数据集仓储
     * @param fieldRepository 字段仓储
     * @param datasourceRepository 数据源仓储
     * @param queryRouter 取数路由
     * @param scopeSupport 行级范围
     * @param filePort 文件端口
     * @param properties BI 配置
     * @param executor 导出线程池
     */
    public BiExportServiceImpl(BiExportTaskRepository repository,
                               BiChartService chartService,
                               BiDatasetRepository datasetRepository,
                               BiDatasetFieldRepository fieldRepository,
                               BiDatasourceRepository datasourceRepository,
                               BiQueryRouter queryRouter,
                               BiScopeSupport scopeSupport,
                               BiFilePort filePort,
                               BiProperties properties,
                               @Qualifier("biExportExecutor") ThreadPoolTaskExecutor executor) {
        this.repository = repository;
        this.chartService = chartService;
        this.datasetRepository = datasetRepository;
        this.fieldRepository = fieldRepository;
        this.datasourceRepository = datasourceRepository;
        this.queryRouter = queryRouter;
        this.scopeSupport = scopeSupport;
        this.filePort = filePort;
        this.properties = properties;
        this.executor = executor;
    }

    @Override
    public PageResult<ExportTaskView> page(int current, int size, String status) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<BiExportTask> tasks = repository.page(status, pageNo, pageSize);
        List<ExportTaskView> records = tasks.stream().map(this::toView).toList();
        return PageResult.of(records, repository.count(status), pageNo, pageSize);
    }

    @Override
    public ExportTaskView submit(ExportCommand command, Long userId) {
        TenantContext.requireId();
        if (!filePort.enabled()) {
            throw BiErrorCode.exception(BiErrorCode.INTEGRATION_DISABLED,
                    "whale-service-file 地址未配置（whale.bi.integration.file-base-url）");
        }
        String format = normalizeFormat(command.getFormat());
        String targetType = command.getTargetType().trim().toUpperCase(Locale.ROOT);
        BiExportTask task = new BiExportTask();
        task.setTargetType(targetType);
        task.setFormat(format);
        task.setStatus(BiExportTask.STATUS_PENDING);
        task.setRowCount(0L);
        task.setCostMs(0L);
        if (BiExportTask.TARGET_DATASET.equals(targetType)) {
            task.setDatasetId(requireDataset(command.getDatasetId()).getId());
        } else {
            task.setChartId(requireChart(command.getChartId()).getId());
        }
        repository.insert(task);
        Long taskId = task.getId();
        executor.execute(() -> run(taskId, userId));
        return toView(task);
    }

    @Override
    public ExportTaskView detail(Long id) {
        TenantContext.requireId();
        return toView(require(id));
    }

    @Override
    public ExportFileView download(Long id) {
        TenantContext.requireId();
        BiExportTask task = require(id);
        if (!BiExportTask.STATUS_SUCCESS.equals(task.getStatus()) || task.getFileId() == null) {
            throw BiErrorCode.exception(BiErrorCode.EXPORT_RUN_FAILED, "导出尚未成功，暂无文件可下载");
        }
        byte[] content = filePort.download(task.getFileId());
        String fileName = StringUtils.hasText(task.getFileName()) ? task.getFileName()
                : "bi-export-" + task.getId() + "." + extension(task.getFormat());
        return new ExportFileView(fileName, content);
    }

    @Override
    public int purgeExpired() {
        int retentionDays = properties.getExport().getRetentionDays();
        if (retentionDays <= 0) {
            return 0;
        }
        LocalDateTime cutoff = LocalDateTime.now().minusDays(retentionDays);
        int limit = Math.max(properties.getExport().getPurgeBatchSize(), 1);
        List<BiExportTask> expired = repository.listExpired(cutoff, limit);
        int purged = 0;
        for (BiExportTask task : expired) {
            try {
                if (task.getTenantId() != null) {
                    TenantContext.set(task.getTenantId());
                }
                if (task.getFileId() != null) {
                    filePort.delete(task.getFileId());
                }
                repository.deleteById(task.getId());
                purged++;
            } catch (RuntimeException exception) {
                log.warn("BI 导出保留期清理失败: taskId={}, tenantId={}, reason={}",
                        task.getId(), task.getTenantId(), messageOf(exception));
            } finally {
                TenantContext.clear();
            }
        }
        if (purged > 0) {
            log.info("BI 导出保留期清理完成: cutoff={}, purged={}", cutoff, purged);
        }
        return purged;
    }

    /**
     * 卡死任务回收原因（写入 {@code error_message}，前端直接可见）。
     */
    private static final String STALE_ERROR = "任务长时间未结束，已按执行线程中断回收，请重新发起导出";

    @Override
    public int recoverStale() {
        int staleMinutes = properties.getExport().getStaleMinutes();
        if (staleMinutes <= 0) {
            return 0;
        }
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime cutoff = now.minusMinutes(staleMinutes);
        int limit = Math.max(properties.getExport().getPurgeBatchSize(), 1);
        List<BiExportTask> stale = repository.listStale(cutoff, limit);
        int recovered = 0;
        for (BiExportTask task : stale) {
            try {
                if (task.getTenantId() != null) {
                    TenantContext.set(task.getTenantId());
                }
                LocalDateTime start = task.getStartedAt() != null ? task.getStartedAt() : task.getCreateTime();
                task.setStatus(BiExportTask.STATUS_FAILED);
                task.setErrorMessage(STALE_ERROR);
                task.setFinishedAt(now);
                if (start != null) {
                    task.setCostMs(Duration.between(start, now).toMillis());
                }
                repository.update(task);
                recovered++;
            } catch (RuntimeException exception) {
                log.warn("BI 导出卡死任务回收失败: taskId={}, tenantId={}, reason={}",
                        task.getId(), task.getTenantId(), messageOf(exception));
            } finally {
                TenantContext.clear();
            }
        }
        if (recovered > 0) {
            log.info("BI 导出卡死任务回收完成: cutoff={}, recovered={}", cutoff, recovered);
        }
        return recovered;
    }

    /**
     * 后台执行导出：取数 → 生成 CSV / XLSX → 上传文件 → 回写状态。
     *
     * @param taskId 任务主键
     * @param userId 发起人
     */
    private void run(Long taskId, Long userId) {
        BiExportTask task = repository.findById(taskId).orElse(null);
        if (task == null) {
            log.warn("BI 导出任务不存在，跳过执行: taskId={}", taskId);
            return;
        }
        long start = System.currentTimeMillis();
        task.setStatus(BiExportTask.STATUS_RUNNING);
        task.setStartedAt(LocalDateTime.now());
        repository.update(task);
        try {
            ExportData data = BiExportTask.TARGET_DATASET.equals(task.getTargetType())
                    ? datasetData(task.getDatasetId(), userId) : chartData(task.getChartId(), userId);
            byte[] content = FORMAT_XLSX.equals(task.getFormat())
                    ? BiXlsxBuilder.build(data.headers(), data.rows(), data.maskedColumns())
                    : BiCsvBuilder.build(data.headers(), data.rows(), data.maskedColumns());
            String fileName = fileName(task, data);
            long fileId = filePort.upload(content, fileName, userId);
            task.setFileId(fileId);
            task.setFileName(fileName);
            task.setRowCount(data.rows().size());
            task.setStatus(BiExportTask.STATUS_SUCCESS);
            task.setErrorMessage(null);
            log.info("BI 导出完成: taskId={}, targetType={}, rows={}, fileId={}",
                    taskId, task.getTargetType(), data.rows().size(), fileId);
        } catch (RuntimeException exception) {
            String message = messageOf(exception);
            task.setStatus(BiExportTask.STATUS_FAILED);
            task.setErrorMessage(truncate(message));
            log.warn("BI 导出失败: taskId={}, targetType={}, reason={}", taskId, task.getTargetType(), message);
        } finally {
            task.setCostMs(System.currentTimeMillis() - start);
            task.setFinishedAt(LocalDateTime.now());
            repository.update(task);
        }
    }

    /**
     * 取图表数据。
     *
     * @param chartId 图表主键
     * @param userId 发起人（行级范围按此人收窄）
     * @return 导出数据
     */
    private ExportData chartData(Long chartId, Long userId) {
        ChartView chart = requireChart(chartId);
        ChartDataView data = chartService.previewData(chartId, userId);
        List<ChartColumnView> columns = data.getColumns() == null ? List.of() : data.getColumns();
        List<String> headers = new ArrayList<>(columns.size());
        Set<String> sensitive = sensitiveFields(chart.getDatasetId());
        Set<Integer> masked = new HashSet<>();
        for (int index = 0; index < columns.size(); index++) {
            ChartColumnView column = columns.get(index);
            headers.add(StringUtils.hasText(column.getLabel()) ? column.getLabel() : column.getKey());
            if (column.getField() != null && sensitive.contains(column.getField().toLowerCase(Locale.ROOT))) {
                masked.add(index);
            }
        }
        List<List<Object>> rows = data.getRows() == null ? List.of() : data.getRows();
        return new ExportData(headers, rows, masked, chart.getCode());
    }

    /**
     * 取数据集数据（强制租户条件 + 行级范围 + 行数上限）。
     *
     * @param datasetId 数据集主键
     * @param userId 发起人（行级范围按此人收窄）
     * @return 导出数据
     */
    private ExportData datasetData(Long datasetId, Long userId) {
        BiDataset dataset = requireDataset(datasetId);
        List<BiDatasetField> fields = fieldRepository.listByDatasetId(dataset.getId());
        if (fields == null || fields.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.EXPORT_TARGET_INVALID,
                    "数据集尚未发现字段，请先在数据集页执行字段发现");
        }
        BiDatasource datasource = datasourceRepository.findById(dataset.getDatasourceId())
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND));
        long tenantId = TenantContext.requireId();
        String tenantColumn = StringUtils.hasText(dataset.getTenantColumn())
                ? dataset.getTenantColumn().trim() : BiSqlGuard.DEFAULT_TENANT_COLUMN;
        String column = BiExtractNames.requireIdentifier(tenantColumn, "租户列");
        int maxRows = Math.max(properties.getQuery().getMaxRows(), 1);
        BiScopeFilter scope = scopeSupport.filterOf(dataset, userId);
        StringBuilder sql = new StringBuilder("SELECT * FROM (\n").append(BiQuerySources.source(dataset))
                .append("\n) bi_ds WHERE bi_ds.`").append(column).append("` = ?");
        List<Object> params = new ArrayList<>();
        params.add(tenantId);
        scope.append(sql, params, datasource.getDialect());
        sql.append(" LIMIT ").append(maxRows + 1);
        BiQueryResult result = queryRouter.query(dataset, datasource, sql.toString(), params,
                maxRows + 1, false);
        List<String> headers = new ArrayList<>(fields.size());
        Set<Integer> masked = new HashSet<>();
        List<BiDatasetField> ordered = fields.stream()
                .sorted((left, right) -> Integer.compare(left.getSortNo(), right.getSortNo()))
                .toList();
        for (int index = 0; index < ordered.size(); index++) {
            BiDatasetField field = ordered.get(index);
            headers.add(StringUtils.hasText(field.getFieldLabel())
                    ? field.getFieldLabel() : field.getFieldKey());
            if (field.isSensitive()) {
                masked.add(index);
            }
        }
        List<List<Object>> rows = result.getRows() == null ? List.of() : new ArrayList<>(result.getRows());
        if (rows.size() > maxRows) {
            rows = new ArrayList<>(rows.subList(0, maxRows));
        }
        return new ExportData(headers, rows, masked, dataset.getCode());
    }

    /**
     * 取数据集敏感字段键集合（小写）。
     *
     * @param datasetId 数据集主键
     * @return 敏感字段键
     */
    private Set<String> sensitiveFields(Long datasetId) {
        Set<String> keys = new HashSet<>();
        if (datasetId == null) {
            return keys;
        }
        List<BiDatasetField> fields = fieldRepository.listByDatasetId(datasetId);
        if (fields == null) {
            return keys;
        }
        for (BiDatasetField field : fields) {
            if (field.isSensitive() && field.getFieldKey() != null) {
                keys.add(field.getFieldKey().toLowerCase(Locale.ROOT));
            }
        }
        return keys;
    }

    /**
     * 生成导出文件名。
     *
     * @param task 任务
     * @param data 导出数据
     * @return 文件名
     */
    private String fileName(BiExportTask task, ExportData data) {
        String code = StringUtils.hasText(data.code()) ? data.code().replaceAll(ILLEGAL_FILE_CHARS, "_") : "data";
        return "bi-" + task.getTargetType().toLowerCase(Locale.ROOT) + "-" + code + "-"
                + LocalDateTime.now().format(TIMESTAMP) + "." + extension(task.getFormat());
    }

    /**
     * 格式对应文件后缀。
     *
     * @param format 导出格式
     * @return 文件后缀（不含点）
     */
    private String extension(String format) {
        return FORMAT_XLSX.equalsIgnoreCase(format) ? "xlsx" : "csv";
    }

    /**
     * 校验并返回图表。
     *
     * @param chartId 图表主键
     * @return 图表
     */
    private ChartView requireChart(Long chartId) {
        if (chartId == null) {
            throw BiErrorCode.exception(BiErrorCode.EXPORT_TARGET_INVALID, "图表ID不能为空");
        }
        try {
            return chartService.detail(chartId);
        } catch (BizException exception) {
            throw BiErrorCode.exception(BiErrorCode.EXPORT_TARGET_INVALID, exception.getMessage());
        }
    }

    /**
     * 校验并返回数据集。
     *
     * @param datasetId 数据集主键
     * @return 数据集
     */
    private BiDataset requireDataset(Long datasetId) {
        if (datasetId == null) {
            throw BiErrorCode.exception(BiErrorCode.EXPORT_TARGET_INVALID, "数据集ID不能为空");
        }
        return datasetRepository.findById(datasetId)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.EXPORT_TARGET_INVALID,
                        "数据集不存在或已删除"));
    }

    /**
     * 校验导出格式。
     *
     * @param format 格式
     * @return 规范化后的格式
     */
    private String normalizeFormat(String format) {
        String normalized = StringUtils.hasText(format) ? format.trim().toUpperCase(Locale.ROOT) : FORMAT_CSV;
        if (!FORMAT_CSV.equals(normalized) && !FORMAT_XLSX.equals(normalized)) {
            throw BiErrorCode.exception(BiErrorCode.EXPORT_FORMAT_UNSUPPORTED, normalized);
        }
        return normalized;
    }

    /**
     * 按主键加载任务。
     *
     * @param id 主键
     * @return 任务
     */
    private BiExportTask require(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.EXPORT_TASK_NOT_FOUND);
        }
        return repository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.EXPORT_TASK_NOT_FOUND));
    }

    /**
     * 截断错误信息。
     *
     * @param message 信息
     * @return 截断后的信息
     */
    private String truncate(String message) {
        if (message == null) {
            return null;
        }
        return message.length() > MAX_ERROR_LENGTH ? message.substring(0, MAX_ERROR_LENGTH) : message;
    }

    /**
     * 取异常可读信息。
     *
     * @param exception 异常
     * @return 信息
     */
    private String messageOf(RuntimeException exception) {
        String message = exception.getMessage();
        return StringUtils.hasText(message) ? message : exception.getClass().getSimpleName();
    }

    /**
     * 视图装配。
     *
     * @param task 任务
     * @return 视图
     */
    private ExportTaskView toView(BiExportTask task) {
        ExportTaskView view = new ExportTaskView();
        view.setId(task.getId());
        view.setTargetType(task.getTargetType());
        view.setChartId(task.getChartId());
        view.setDatasetId(task.getDatasetId());
        view.setFormat(task.getFormat());
        view.setFileId(task.getFileId());
        view.setFileName(task.getFileName());
        view.setRowCount(task.getRowCount());
        view.setStatus(task.getStatus());
        view.setErrorMessage(task.getErrorMessage());
        view.setCostMs(task.getCostMs());
        view.setStartedAt(task.getStartedAt());
        view.setFinishedAt(task.getFinishedAt());
        view.setCreateTime(task.getCreateTime());
        return view;
    }

    /**
     * 导出数据（表头 + 数据行 + 掩码列 + 业务编码）。
     *
     * @param headers 表头
     * @param rows 数据行
     * @param maskedColumns 掩码列下标
     * @param code 图表 / 数据集编码（文件名用）
     */
    private record ExportData(List<String> headers, List<List<Object>> rows,
                              Set<Integer> maskedColumns, String code) {
    }
}
