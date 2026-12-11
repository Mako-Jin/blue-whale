package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.ExtractTaskSaveCommand;
import com.bluewhale.bi.application.service.BiExtractService;
import com.bluewhale.bi.application.view.ExtractCheckView;
import com.bluewhale.bi.application.view.ExtractRunView;
import com.bluewhale.bi.application.view.ExtractTaskView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.extract.BiExtractNames;
import com.bluewhale.bi.domain.extract.BiExtractStore;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
import com.bluewhale.bi.domain.model.BiExtractCheck;
import com.bluewhale.bi.domain.model.BiExtractRun;
import com.bluewhale.bi.domain.model.BiExtractTask;
import com.bluewhale.bi.domain.model.BiQueryResult;
import com.bluewhale.bi.domain.model.DatasetFieldType;
import com.bluewhale.bi.domain.query.BiQueryEngine;
import com.bluewhale.bi.domain.repository.BiDatasetFieldRepository;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.domain.repository.BiExtractCheckRepository;
import com.bluewhale.bi.domain.repository.BiExtractRunRepository;
import com.bluewhale.bi.domain.repository.BiExtractTaskRepository;
import com.bluewhale.bi.domain.security.BiSecretCipher;
import com.bluewhale.bi.domain.sql.BiSqlGuard;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * BI 抽取用例实现。
 *
 * <p><b>水位口径</b>：{@code last_watermark} 表示「已成功写入宽表的最大水位」。增量运行读取
 * {@code 水位 >= last_watermark} 并按水位升序取一批，写入前先删除 {@code 水位 >= last_watermark}
 * 的行，因此同一批数据重跑是幂等的。若整批都停在同一水位（同一时刻行数超过批量上限），
 * 水位无法推进，本次运行直接失败并提示调大批量，避免静默漏数。</p>
 *
 * <p><b>失败可见</b>：每次运行都写 {@code bi_extract_run}；任务上的 {@code last_status /
 * last_error / last_rows / last_cost_ms} 同步更新，成功时清空错误信息。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BiExtractServiceImpl implements BiExtractService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 200;

    /** 默认批量 */
    private static final int DEFAULT_BATCH_SIZE = 2000;

    /** 批量下限 */
    private static final int MIN_BATCH_SIZE = 100;

    /** 批量上限 */
    private static final int MAX_BATCH_SIZE = 20000;

    /** 全量模式 */
    private static final String MODE_FULL = "FULL";

    /** 增量模式 */
    private static final String MODE_INCREMENT = "INCREMENT";

    /** 手动触发 */
    private static final String TRIGGER_MANUAL = "MANUAL";

    /** 调度触发 */
    private static final String TRIGGER_CRON = "CRON";

    /** 成功 */
    private static final String STATUS_SUCCESS = "SUCCESS";

    /** 失败 */
    private static final String STATUS_FAILED = "FAILED";

    /** 从未运行 */
    private static final String STATUS_NEVER = "NEVER";

    /** 抽取模式 */
    private static final String SOURCE_MODE_EXTRACT = "EXTRACT";

    /** 错误信息入库长度上限 */
    private static final int MAX_ERROR_LENGTH = 900;

    private final BiExtractTaskRepository taskRepository;

    private final BiExtractRunRepository runRepository;

    private final BiExtractCheckRepository checkRepository;

    private final BiDatasetRepository datasetRepository;

    private final BiDatasetFieldRepository fieldRepository;

    private final BiDatasourceRepository datasourceRepository;

    private final BiSecretCipher secretCipher;

    private final BiQueryEngine queryEngine;

    private final BiExtractStore extractStore;

    @Override
    public PageResult<ExtractTaskView> page(int current, int size, Long datasetId, Integer status) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<BiExtractTask> tasks = taskRepository.page(datasetId, status, pageNo, pageSize);
        Map<Long, BiDataset> datasets = loadDatasets(tasks);
        List<ExtractTaskView> records = tasks.stream()
                .map(task -> toView(task, datasets.get(task.getDatasetId())))
                .toList();
        return PageResult.of(records, taskRepository.count(datasetId, status), pageNo, pageSize);
    }

    @Override
    public ExtractTaskView detail(Long id) {
        TenantContext.requireId();
        BiExtractTask task = requireTask(id);
        return toView(task, datasetRepository.findById(task.getDatasetId()).orElse(null));
    }

    @Override
    public ExtractTaskView create(ExtractTaskSaveCommand command) {
        TenantContext.requireId();
        BiDataset dataset = requireExtractDataset(command.getDatasetId());
        taskRepository.findByDatasetId(dataset.getId()).ifPresent(existing -> {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_TASK_EXISTS);
        });
        List<BiDatasetField> fields = requireFields(dataset.getId());
        BiExtractTask task = new BiExtractTask();
        task.setDatasetId(dataset.getId());
        apply(task, command, fields, dataset);
        task.setStatus(command.getStatus() == null ? 1 : normalizeStatus(command.getStatus()));
        task.setLastStatus(STATUS_NEVER);
        task.setLastRows(0L);
        task.setLastCostMs(0L);
        ensureTable(task, dataset, fields);
        taskRepository.insert(task);
        return toView(task, dataset);
    }

    @Override
    public ExtractTaskView update(Long id, ExtractTaskSaveCommand command) {
        TenantContext.requireId();
        BiExtractTask task = requireTask(id);
        BiDataset dataset = requireExtractDataset(command.getDatasetId());
        if (!dataset.getId().equals(task.getDatasetId())) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_TASK_EXISTS,
                    "抽取任务与数据集绑定后不可更换数据集");
        }
        List<BiDatasetField> fields = requireFields(dataset.getId());
        String previousWatermark = task.getWatermarkField();
        String previousMode = task.getExtractMode();
        apply(task, command, fields, dataset);
        if (command.getStatus() != null) {
            task.setStatus(normalizeStatus(command.getStatus()));
        }
        if (!equalsIgnoreCase(previousWatermark, task.getWatermarkField())
                || !equalsIgnoreCase(previousMode, task.getExtractMode())) {
            task.setLastWatermark(null);
        }
        ensureTable(task, dataset, fields);
        taskRepository.update(task);
        return toView(task, dataset);
    }

    @Override
    public void delete(Long id) {
        TenantContext.requireId();
        BiExtractTask task = requireTask(id);
        dropTableQuietly(task.getExtractTable());
        taskRepository.deleteById(id);
    }

    @Override
    public ExtractRunView run(Long id) {
        TenantContext.requireId();
        BiExtractTask task = requireTask(id);
        return execute(task, TRIGGER_MANUAL);
    }

    @Override
    public ExtractRunView runForSchedule(Long id) {
        BiExtractTask task = requireTask(id);
        return execute(task, TRIGGER_CRON);
    }

    @Override
    public List<ExtractRunView> runs(Long id, int limit) {
        TenantContext.requireId();
        requireTask(id);
        return runRepository.listByTaskId(id, limit).stream().map(this::toRunView).toList();
    }

    @Override
    public ExtractCheckView check(Long id) {
        TenantContext.requireId();
        BiExtractTask task = requireTask(id);
        BiDataset dataset = datasetRepository.findById(task.getDatasetId())
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND));
        List<BiDatasetField> fields = requireFields(dataset.getId());
        String table = requireTable(task, dataset);
        String tenantColumn = tenantColumn(dataset);
        BiDatasetField sumField = sumField(fields);
        long tenantId = TenantContext.requireId();
        BiDatasource datasource = requireDatasource(dataset.getDatasourceId());
        String password = secretCipher.decrypt(datasource.getPasswordCipher());
        String watermarkColumn = task.getWatermarkField();
        long sourceRows = countSource(datasource, password, dataset, tenantColumn, tenantId,
                task.getLastWatermark(), watermarkColumn, sumField);
        BigDecimal sourceSum = sumField == null ? null
                : sumSource(datasource, password, dataset, tenantColumn, tenantId,
                        task.getLastWatermark(), watermarkColumn, sumField);
        long targetRows = extractStore.countRows(table, tenantColumn, tenantId);
        BigDecimal targetSum = sumField == null ? null
                : extractStore.sumColumn(table, tenantColumn, tenantId, sumField.getFieldKey());
        boolean matched = sourceRows == targetRows && sameSum(sourceSum, targetSum);
        BiExtractCheck check = new BiExtractCheck();
        check.setTaskId(task.getId());
        check.setDatasetId(dataset.getId());
        check.setCheckType("COUNT_SUM");
        check.setWatermarkUpper(task.getLastWatermark());
        check.setSourceRows(sourceRows);
        check.setTargetRows(targetRows);
        check.setSourceSum(sourceSum);
        check.setTargetSum(targetSum);
        check.setMatched(matched);
        check.setMessage(matched ? "行数" + (sumField == null ? "" : "与度量合计") + "一致"
                : buildMismatchMessage(sourceRows, targetRows, sourceSum, targetSum));
        check.setCheckedAt(LocalDateTime.now());
        checkRepository.insert(check);
        return toCheckView(check);
    }

    @Override
    public List<ExtractCheckView> checks(Long id, int limit) {
        TenantContext.requireId();
        requireTask(id);
        return checkRepository.listByTaskId(id, limit).stream().map(this::toCheckView).toList();
    }

    @Override
    public void syncForDataset(BiDataset dataset, List<BiDatasetField> fields, String watermarkField) {
        if (dataset == null || !dataset.isExtract()) {
            return;
        }
        String watermark = StringUtils.hasText(watermarkField) ? watermarkField.trim() : null;
        upsert(dataset, fields, watermark == null ? MODE_FULL : MODE_INCREMENT, watermark);
    }

    @Override
    public void refreshForDataset(BiDataset dataset, List<BiDatasetField> fields) {
        if (dataset == null || !dataset.isExtract()) {
            return;
        }
        BiExtractTask existing = taskRepository.findByDatasetId(dataset.getId()).orElse(null);
        String mode = existing != null && MODE_INCREMENT.equalsIgnoreCase(existing.getExtractMode())
                ? MODE_INCREMENT : MODE_FULL;
        String watermark = MODE_INCREMENT.equals(mode) && existing != null
                ? existing.getWatermarkField() : null;
        upsert(dataset, fields, mode, watermark);
    }

    /**
     * 同步任务与宽表（数据集保存 / 字段刷新共用）。
     *
     * @param dataset 数据集
     * @param fields 字段
     * @param mode 抽取模式
     * @param watermarkField 水位字段（全量模式为空）
     */
    private void upsert(BiDataset dataset, List<BiDatasetField> fields, String mode,
                        String watermarkField) {
        List<BiDatasetField> targetFields = fields == null ? List.of() : fields;
        BiExtractNames.requireColumns(targetFields.stream()
                .map(BiDatasetField::getFieldKey).toList());
        String table = dataset.getExtractTable();
        if (!StringUtils.hasText(table)) {
            table = BiExtractNames.tableName(dataset.getId(), dataset.getCode());
            dataset.setExtractTable(table);
            datasetRepository.update(dataset);
        }
        BiExtractTask task = taskRepository.findByDatasetId(dataset.getId()).orElse(null);
        boolean created = task == null;
        if (created) {
            task = new BiExtractTask();
            task.setDatasetId(dataset.getId());
            task.setBatchSize(DEFAULT_BATCH_SIZE);
            task.setStatus(1);
            task.setLastStatus(STATUS_NEVER);
            task.setLastRows(0L);
            task.setLastCostMs(0L);
        }
        if (!created && (!equalsIgnoreCase(task.getExtractMode(), mode)
                || !equalsIgnoreCase(task.getWatermarkField(), watermarkField))) {
            task.setLastWatermark(null);
        }
        task.setExtractMode(mode);
        task.setWatermarkField(watermarkField);
        task.setExtractTable(table);
        ensureTable(task, dataset, targetFields);
        if (created) {
            taskRepository.insert(task);
        } else {
            taskRepository.update(task);
        }
    }

    @Override
    public void removeForDataset(Long datasetId) {
        if (datasetId == null) {
            return;
        }
        BiExtractTask task = taskRepository.findByDatasetId(datasetId).orElse(null);
        if (task == null) {
            return;
        }
        String table = task.getExtractTable();
        if (!StringUtils.hasText(table)) {
            table = datasetRepository.findById(datasetId).map(BiDataset::getExtractTable).orElse(null);
        }
        dropTableQuietly(table);
        taskRepository.deleteById(task.getId());
    }

    /**
     * 执行一次抽取（同步），无论成败都写运行明细。
     *
     * @param task 任务
     * @param triggerType 触发方式
     * @return 运行明细视图
     */
    private ExtractRunView execute(BiExtractTask task, String triggerType) {
        BiDataset dataset = datasetRepository.findById(task.getDatasetId())
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND));
        List<BiDatasetField> fields = requireFields(dataset.getId());
        String table = requireTable(task, dataset);
        String tenantColumn = tenantColumn(dataset);
        long tenantId = TenantContext.requireId();
        String mode = MODE_FULL.equalsIgnoreCase(task.getExtractMode()) ? MODE_FULL : MODE_INCREMENT;
        BiDatasetField watermarkField = mode.equals(MODE_INCREMENT)
                ? requireWatermarkField(task, fields) : null;
        LocalDateTime startedAt = LocalDateTime.now();
        long start = System.currentTimeMillis();
        String watermarkBefore = task.getLastWatermark();
        BiExtractRun run = new BiExtractRun();
        run.setTaskId(task.getId());
        run.setDatasetId(dataset.getId());
        run.setTriggerType(triggerType);
        run.setExtractMode(mode);
        run.setWatermarkBefore(watermarkBefore);
        run.setStartedAt(startedAt);
        try {
            String since = mode.equals(MODE_INCREMENT) ? watermarkBefore : null;
            SourceBatch batch = readSource(dataset, fields, watermarkField, since, task.getBatchSize(),
                    tenantColumn, tenantId);
            if (batch.hasMore && batch.watermarkAfter != null && equalsIgnoreCase(batch.watermarkAfter, since)
                    && batch.rows.size() >= task.getBatchSize()) {
                throw BiErrorCode.exception(BiErrorCode.EXTRACT_WATERMARK_STALLED,
                        "水位停在 " + batch.watermarkAfter + "，单批 " + task.getBatchSize() + " 行已耗尽");
            }
            if (mode.equals(MODE_FULL)) {
                extractStore.deleteAll(table, tenantColumn, tenantId);
            } else if (since != null) {
                extractStore.deleteSince(table, tenantColumn, tenantId,
                        watermarkField.getFieldKey(), since);
            }
            int written = extractStore.insertBatch(table, fields, batch.rows);
            task.setLastWatermark(batch.watermarkAfter == null ? watermarkBefore : batch.watermarkAfter);
            task.setLastStatus(STATUS_SUCCESS);
            task.setLastRows(written);
            task.setLastCostMs(System.currentTimeMillis() - start);
            task.setLastError(null);
            task.setLastRunAt(LocalDateTime.now());
            taskRepository.update(task);
            run.setStatus(STATUS_SUCCESS);
            run.setReadRows(batch.rows.size());
            run.setWrittenRows(written);
            run.setWatermarkAfter(task.getLastWatermark());
            run.setCostMs(task.getLastCostMs());
            run.setFinishedAt(LocalDateTime.now());
            runRepository.insert(run);
            log.info("BI 抽取完成: taskId={}, datasetId={}, mode={}, rows={}, watermark={}",
                    task.getId(), dataset.getId(), mode, written, task.getLastWatermark());
            return toRunView(run);
        } catch (RuntimeException exception) {
            String message = messageOf(exception);
            long cost = System.currentTimeMillis() - start;
            task.setLastStatus(STATUS_FAILED);
            task.setLastCostMs(cost);
            task.setLastError(truncate(message));
            task.setLastRunAt(LocalDateTime.now());
            taskRepository.update(task);
            run.setStatus(STATUS_FAILED);
            run.setWrittenRows(0L);
            run.setCostMs(cost);
            run.setErrorMessage(truncate(message));
            run.setFinishedAt(LocalDateTime.now());
            runRepository.insert(run);
            log.warn("BI 抽取失败: taskId={}, datasetId={}, reason={}", task.getId(), dataset.getId(), message);
            if (exception instanceof BizException bizException) {
                throw bizException;
            }
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_RUN_FAILED, message);
        }
    }

    /**
     * 从源库读取一批数据。
     *
     * @param dataset 数据集
     * @param fields 字段
     * @param watermarkField 水位字段（全量模式为空）
     * @param since 水位下界（增量模式可空）
     * @param batchSize 批量
     * @param tenantColumn 租户列
     * @param tenantId 租户
     * @return 读取结果
     */
    private SourceBatch readSource(BiDataset dataset, List<BiDatasetField> fields,
                                   BiDatasetField watermarkField, String since, int batchSize,
                                   String tenantColumn, long tenantId) {
        BiDatasource datasource = requireDatasource(dataset.getDatasourceId());
        String password = secretCipher.decrypt(datasource.getPasswordCipher());
        StringBuilder sql = new StringBuilder("SELECT * FROM (\n")
                .append(BiSqlGuard.stripTrailingSemicolon(dataset.getSqlText()))
                .append("\n) bi_ds WHERE bi_ds.").append(quote(tenantColumn)).append(" = ?");
        List<Object> params = new ArrayList<>();
        params.add(tenantId);
        if (watermarkField != null) {
            if (since != null) {
                sql.append(" AND bi_ds.").append(quote(watermarkField.getFieldKey())).append(" >= ?");
                params.add(since);
            }
            sql.append(" ORDER BY bi_ds.").append(quote(watermarkField.getFieldKey())).append(" ASC");
        }
        int limit = batchSize + 1;
        sql.append(" LIMIT ").append(limit);
        BiQueryResult result = queryEngine.query(datasource, password, sql.toString(), params, limit);
        List<List<Object>> rows = new ArrayList<>(result.getRows());
        boolean hasMore = rows.size() > batchSize;
        if (hasMore) {
            rows = new ArrayList<>(rows.subList(0, batchSize));
        }
        SourceBatch batch = new SourceBatch();
        batch.rows = rows;
        batch.hasMore = hasMore;
        if (watermarkField != null && !rows.isEmpty()) {
            int index = indexOf(fields, watermarkField.getFieldKey());
            List<Object> lastRow = rows.get(rows.size() - 1);
            batch.watermarkAfter = BiExtractNames.watermarkText(index >= 0 && index < lastRow.size()
                    ? lastRow.get(index) : null);
        }
        return batch;
    }

    /**
     * 建宽表；结构变化时重置水位（需要从源库重新抽取）。
     *
     * @param task 任务
     * @param dataset 数据集
     * @param fields 字段
     */
    private void ensureTable(BiExtractTask task, BiDataset dataset, List<BiDatasetField> fields) {
        String table = task.getExtractTable();
        if (!StringUtils.hasText(table)) {
            table = StringUtils.hasText(dataset.getExtractTable())
                    ? dataset.getExtractTable()
                    : BiExtractNames.tableName(dataset.getId(), dataset.getCode());
            task.setExtractTable(table);
        }
        String tenantColumn = tenantColumn(dataset);
        String watermark = MODE_INCREMENT.equalsIgnoreCase(task.getExtractMode())
                ? requireWatermarkField(task, fields).getFieldKey() : null;
        BiExtractStore.EnsureResult result = extractStore.ensureTable(table, fields, tenantColumn,
                watermark);
        if (result != BiExtractStore.EnsureResult.KEPT) {
            task.setLastWatermark(null);
            log.info("BI 宽表已{}: table={}, datasetId={}", result == BiExtractStore.EnsureResult.CREATED
                    ? "创建" : "重建", table, dataset.getId());
        }
    }

    /**
     * 把保存命令写入任务。
     *
     * @param task 任务
     * @param command 命令
     * @param fields 字段
     * @param dataset 数据集
     */
    private void apply(BiExtractTask task, ExtractTaskSaveCommand command, List<BiDatasetField> fields,
                       BiDataset dataset) {
        String mode = StringUtils.hasText(command.getExtractMode())
                ? command.getExtractMode().trim().toUpperCase(Locale.ROOT)
                : (StringUtils.hasText(command.getWatermarkField()) ? MODE_INCREMENT : MODE_FULL);
        String watermark = StringUtils.hasText(command.getWatermarkField())
                ? command.getWatermarkField().trim() : null;
        if (MODE_INCREMENT.equals(mode)) {
            task.setWatermarkField(watermark);
            requireWatermarkField(task, fields);
        } else {
            task.setWatermarkField(null);
        }
        task.setExtractMode(mode);
        int batchSize = command.getBatchSize() == null ? DEFAULT_BATCH_SIZE : command.getBatchSize();
        task.setBatchSize(Math.min(Math.max(batchSize, MIN_BATCH_SIZE), MAX_BATCH_SIZE));
        task.setCron(StringUtils.hasText(command.getCron()) ? command.getCron().trim() : null);
        task.setDescription(StringUtils.hasText(command.getDescription())
                ? command.getDescription().trim() : null);
        task.setExtractTable(StringUtils.hasText(dataset.getExtractTable())
                ? dataset.getExtractTable()
                : BiExtractNames.tableName(dataset.getId(), dataset.getCode()));
    }

    /**
     * 校验并返回水位字段。
     *
     * @param task 任务
     * @param fields 字段
     * @return 水位字段
     */
    private BiDatasetField requireWatermarkField(BiExtractTask task, List<BiDatasetField> fields) {
        String watermark = task.getWatermarkField();
        if (!StringUtils.hasText(watermark)) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_WATERMARK_FIELD_INVALID,
                    "增量模式必须指定水位字段");
        }
        for (BiDatasetField field : fields) {
            if (field.getFieldKey() != null && field.getFieldKey().equalsIgnoreCase(watermark)) {
                if (field.getFieldType() == DatasetFieldType.DIMENSION) {
                    throw BiErrorCode.exception(BiErrorCode.EXTRACT_WATERMARK_FIELD_INVALID,
                            "水位字段必须是时间或数值字段：" + watermark);
                }
                return field;
            }
        }
        throw BiErrorCode.exception(BiErrorCode.EXTRACT_WATERMARK_FIELD_INVALID,
                "水位字段 " + watermark + " 不在数据集字段内");
    }

    /**
     * 选择对账用的度量字段（第一个数值型度量）。
     *
     * @param fields 字段
     * @return 度量字段；没有返回 {@code null}
     */
    private BiDatasetField sumField(List<BiDatasetField> fields) {
        for (BiDatasetField field : fields) {
            if (field.getFieldType() == DatasetFieldType.MEASURE
                    && BiExtractNames.isNumeric(field.getSqlType())) {
                return field;
            }
        }
        return null;
    }

    /**
     * 统计源库行数（水位口径：{@code 水位 <= 上界}）。
     *
     * @param datasource 数据源
     * @param password 明文口令
     * @param dataset 数据集
     * @param tenantColumn 租户列
     * @param tenantId 租户
     * @param upper 水位上界（可空）
     * @param watermarkColumn 水位列（可空；为空表示全量口径）
     * @param sumField 度量字段（可空；为空只统计行数）
     * @return 行数
     */
    private long countSource(BiDatasource datasource, String password, BiDataset dataset,
                             String tenantColumn, long tenantId, String upper,
                             String watermarkColumn, BiDatasetField sumField) {
        BiQueryResult result = queryEngine.query(datasource, password,
                sourceCheckSql(dataset, tenantColumn, upper, watermarkColumn, sumField, false),
                paramsOf(tenantId, upper), 1);
        return firstLong(result);
    }

    /**
     * 汇总源库度量。
     *
     * @param datasource 数据源
     * @param password 明文口令
     * @param dataset 数据集
     * @param tenantColumn 租户列
     * @param tenantId 租户
     * @param upper 水位上界（可空）
     * @param watermarkColumn 水位列（可空）
     * @param sumField 度量字段
     * @return 合计；无数据返回 {@code null}
     */
    private BigDecimal sumSource(BiDatasource datasource, String password, BiDataset dataset,
                                 String tenantColumn, long tenantId, String upper,
                                 String watermarkColumn, BiDatasetField sumField) {
        BiQueryResult result = queryEngine.query(datasource, password,
                sourceCheckSql(dataset, tenantColumn, upper, watermarkColumn, sumField, true),
                paramsOf(tenantId, upper), 1);
        if (result.getRows() == null || result.getRows().isEmpty()) {
            return null;
        }
        List<Object> row = result.getRows().get(0);
        Object value = row.size() > 1 ? row.get(1) : null;
        if (value == null) {
            return null;
        }
        if (value instanceof BigDecimal decimal) {
            return decimal;
        }
        if (value instanceof Number number) {
            return new BigDecimal(number.toString());
        }
        return new BigDecimal(String.valueOf(value));
    }

    /**
     * 构建对账 SQL（服务端拼装，标识符已校验）。
     *
     * @param dataset 数据集
     * @param tenantColumn 租户列
     * @param upper 水位上界
     * @param watermarkColumn 水位列（可空）
     * @param sumField 度量字段
     * @param withSum 是否追加合计
     * @return SQL
     */
    private String sourceCheckSql(BiDataset dataset, String tenantColumn, String upper,
                                  String watermarkColumn, BiDatasetField sumField, boolean withSum) {
        StringBuilder sql = new StringBuilder("SELECT COUNT(*) AS bi_cnt");
        if (withSum && sumField != null) {
            sql.append(", SUM(bi_ds.").append(quote(sumField.getFieldKey())).append(") AS bi_sum");
        }
        sql.append(" FROM (\n").append(BiSqlGuard.stripTrailingSemicolon(dataset.getSqlText()))
                .append("\n) bi_ds WHERE bi_ds.").append(quote(tenantColumn)).append(" = ?");
        if (upper != null) {
            if (watermarkColumn == null || watermarkColumn.isBlank()) {
                throw BiErrorCode.exception(BiErrorCode.EXTRACT_CHECK_MISMATCH,
                        "按水位对账需要水位字段，请先切换为增量模式并执行一次抽取");
            }
            sql.append(" AND bi_ds.")
                    .append(quote(BiExtractNames.requireIdentifier(watermarkColumn, "水位字段")))
                    .append(" <= ?");
        }
        return sql.toString();
    }

    /**
     * 构建对账参数。
     *
     * @param tenantId 租户
     * @param upper 水位上界
     * @return 参数列表
     */
    private List<Object> paramsOf(long tenantId, String upper) {
        List<Object> params = new ArrayList<>();
        params.add(tenantId);
        if (upper != null) {
            params.add(upper);
        }
        return params;
    }

    /**
     * 取结果集首行首列。
     *
     * @param result 查询结果
     * @return 数值
     */
    private long firstLong(BiQueryResult result) {
        if (result.getRows() == null || result.getRows().isEmpty()) {
            return 0L;
        }
        List<Object> row = result.getRows().get(0);
        if (row.isEmpty() || row.get(0) == null) {
            return 0L;
        }
        Object value = row.get(0);
        if (value instanceof Number number) {
            return number.longValue();
        }
        return Long.parseLong(String.valueOf(value));
    }

    /**
     * 比较两个合计是否一致（空按 0 处理）。
     *
     * @param source 源库合计
     * @param target 宽表合计
     * @return 一致返回 {@code true}
     */
    private boolean sameSum(BigDecimal source, BigDecimal target) {
        BigDecimal left = source == null ? BigDecimal.ZERO : source;
        BigDecimal right = target == null ? BigDecimal.ZERO : target;
        return left.compareTo(right) == 0;
    }

    /**
     * 构建对账偏差说明。
     *
     * @param sourceRows 源库行数
     * @param targetRows 宽表行数
     * @param sourceSum 源库合计
     * @param targetSum 宽表合计
     * @return 说明
     */
    private String buildMismatchMessage(long sourceRows, long targetRows, BigDecimal sourceSum,
                                        BigDecimal targetSum) {
        StringBuilder message = new StringBuilder();
        message.append("行数 源库 ").append(sourceRows).append(" / 宽表 ").append(targetRows);
        if (sourceSum != null || targetSum != null) {
            message.append("；合计 源库 ").append(sourceSum).append(" / 宽表 ").append(targetSum);
        }
        return message.toString();
    }

    /**
     * 校验宽表名（任务与数据集任一来源）。
     *
     * @param task 任务
     * @param dataset 数据集
     * @return 宽表名
     */
    private String requireTable(BiExtractTask task, BiDataset dataset) {
        String table = StringUtils.hasText(task.getExtractTable())
                ? task.getExtractTable() : dataset.getExtractTable();
        return BiExtractNames.requireTable(table);
    }

    /**
     * 安全删除宽表（表不存在或删除失败只记日志，不阻断数据集删除）。
     *
     * @param table 宽表名
     */
    private void dropTableQuietly(String table) {
        if (!StringUtils.hasText(table) || !table.startsWith(BiExtractNames.TABLE_PREFIX)) {
            return;
        }
        try {
            extractStore.dropTable(table);
        } catch (BizException exception) {
            log.warn("BI 宽表删除失败: table={}, reason={}", table, exception.getMessage());
        }
    }

    /**
     * 加载任务对应的数据集（列表页回填编码/名称）。
     *
     * @param tasks 任务列表
     * @return 数据集主键 → 数据集
     */
    private Map<Long, BiDataset> loadDatasets(List<BiExtractTask> tasks) {
        Set<Long> ids = new HashSet<>();
        for (BiExtractTask task : tasks) {
            if (task.getDatasetId() != null) {
                ids.add(task.getDatasetId());
            }
        }
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<Long, BiDataset> result = new HashMap<>(ids.size());
        for (BiDataset dataset : datasetRepository.listByIds(ids)) {
            result.put(dataset.getId(), dataset);
        }
        return result;
    }

    /**
     * 取数据集字段。
     *
     * @param datasetId 数据集主键
     * @return 字段列表
     */
    private List<BiDatasetField> requireFields(Long datasetId) {
        List<BiDatasetField> fields = fieldRepository.listByDatasetId(datasetId);
        if (fields == null || fields.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_FIELD_INVALID,
                    "数据集尚未发现字段，请先在数据集页执行字段发现");
        }
        return fields;
    }

    /**
     * 按主键加载抽取任务。
     *
     * @param id 主键
     * @return 任务
     */
    private BiExtractTask requireTask(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_TASK_NOT_FOUND);
        }
        return taskRepository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.EXTRACT_TASK_NOT_FOUND));
    }

    /**
     * 加载并要求数据集处于 EXTRACT 模式。
     *
     * @param datasetId 数据集主键
     * @return 数据集
     */
    private BiDataset requireExtractDataset(Long datasetId) {
        BiDataset dataset = datasetId == null ? null : datasetRepository.findById(datasetId)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND));
        if (dataset == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASET_NOT_FOUND);
        }
        if (!SOURCE_MODE_EXTRACT.equalsIgnoreCase(dataset.getSourceMode())) {
            throw BiErrorCode.exception(BiErrorCode.EXTRACT_DATASET_REQUIRED);
        }
        return dataset;
    }

    /**
     * 按主键加载数据源。
     *
     * @param datasourceId 数据源主键
     * @return 数据源
     */
    private BiDatasource requireDatasource(Long datasourceId) {
        if (datasourceId == null) {
            throw BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND);
        }
        return datasourceRepository.findById(datasourceId)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.DATASOURCE_NOT_FOUND));
    }

    /**
     * 取数据集租户列。
     *
     * @param dataset 数据集
     * @return 租户列
     */
    private String tenantColumn(BiDataset dataset) {
        String column = StringUtils.hasText(dataset.getTenantColumn())
                ? dataset.getTenantColumn().trim() : BiSqlGuard.DEFAULT_TENANT_COLUMN;
        return BiExtractNames.requireIdentifier(column, "租户列");
    }

    /**
     * 归一化状态（只接受 0/1）。
     *
     * @param status 状态
     * @return 归一化后的状态
     */
    private int normalizeStatus(int status) {
        return status == 0 ? 0 : 1;
    }

    /**
     * 字段下标（大小写不敏感）。
     *
     * @param fields 字段
     * @param key 字段键
     * @return 下标；不存在返回 -1
     */
    private int indexOf(List<BiDatasetField> fields, String key) {
        for (int index = 0; index < fields.size(); index++) {
            BiDatasetField field = fields.get(index);
            if (field.getFieldKey() != null && field.getFieldKey().equalsIgnoreCase(key)) {
                return index;
            }
        }
        return -1;
    }

    /**
     * 大小写不敏感比较（空值安全）。
     *
     * @param left 左值
     * @param right 右值
     * @return 相等返回 {@code true}
     */
    private boolean equalsIgnoreCase(String left, String right) {
        if (left == null || right == null) {
            return left == null && right == null;
        }
        return left.equalsIgnoreCase(right);
    }

    /**
     * 截断错误信息。
     *
     * @param message 原始信息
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
     * MySQL 反引号引用（标识符已校验）。
     *
     * @param identifier 标识符
     * @return 引用后的标识符
     */
    private String quote(String identifier) {
        return '`' + identifier + '`';
    }

    /**
     * 任务视图装配。
     *
     * @param task 任务
     * @param dataset 数据集（可空）
     * @return 视图
     */
    private ExtractTaskView toView(BiExtractTask task, BiDataset dataset) {
        ExtractTaskView view = new ExtractTaskView();
        view.setId(task.getId());
        view.setDatasetId(task.getDatasetId());
        view.setDatasetCode(dataset == null ? null : dataset.getCode());
        view.setDatasetName(dataset == null ? null : dataset.getName());
        view.setExtractMode(task.getExtractMode());
        view.setWatermarkField(task.getWatermarkField());
        view.setLastWatermark(task.getLastWatermark());
        view.setExtractTable(task.getExtractTable());
        view.setBatchSize(task.getBatchSize());
        view.setCron(task.getCron());
        view.setStatus(task.getStatus());
        view.setLastStatus(task.getLastStatus());
        view.setLastRows(task.getLastRows());
        view.setLastCostMs(task.getLastCostMs());
        view.setLastError(task.getLastError());
        view.setLastRunAt(task.getLastRunAt());
        view.setDescription(task.getDescription());
        view.setUpdateTime(task.getUpdateTime());
        return view;
    }

    /**
     * 运行明细视图装配。
     *
     * @param run 运行明细
     * @return 视图
     */
    private ExtractRunView toRunView(BiExtractRun run) {
        ExtractRunView view = new ExtractRunView();
        view.setId(run.getId());
        view.setTaskId(run.getTaskId());
        view.setDatasetId(run.getDatasetId());
        view.setTriggerType(run.getTriggerType());
        view.setExtractMode(run.getExtractMode());
        view.setStatus(run.getStatus());
        view.setReadRows(run.getReadRows());
        view.setWrittenRows(run.getWrittenRows());
        view.setWatermarkBefore(run.getWatermarkBefore());
        view.setWatermarkAfter(run.getWatermarkAfter());
        view.setCostMs(run.getCostMs());
        view.setErrorMessage(run.getErrorMessage());
        view.setStartedAt(run.getStartedAt());
        view.setFinishedAt(run.getFinishedAt());
        return view;
    }

    /**
     * 对账视图装配。
     *
     * @param check 对账记录
     * @return 视图
     */
    private ExtractCheckView toCheckView(BiExtractCheck check) {
        ExtractCheckView view = new ExtractCheckView();
        view.setId(check.getId());
        view.setTaskId(check.getTaskId());
        view.setDatasetId(check.getDatasetId());
        view.setCheckType(check.getCheckType());
        view.setWatermarkUpper(check.getWatermarkUpper());
        view.setSourceRows(check.getSourceRows());
        view.setTargetRows(check.getTargetRows());
        view.setSourceSum(check.getSourceSum());
        view.setTargetSum(check.getTargetSum());
        view.setMatched(check.isMatched());
        view.setMessage(check.getMessage());
        view.setCheckedAt(check.getCheckedAt());
        return view;
    }

    /**
     * 源库读取结果。
     */
    private static final class SourceBatch {

        /** 数据行 */
        private List<List<Object>> rows = List.of();

        /** 是否还有更多数据 */
        private boolean hasMore;

        /** 本批最大水位 */
        private String watermarkAfter;
    }
}
