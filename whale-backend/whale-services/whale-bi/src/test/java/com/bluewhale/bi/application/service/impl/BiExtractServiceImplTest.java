package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.ExtractTaskSaveCommand;
import com.bluewhale.bi.application.view.ExtractCheckView;
import com.bluewhale.bi.application.view.ExtractRunView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.extract.BiExtractStore;
import com.bluewhale.bi.domain.model.BiDataset;
import com.bluewhale.bi.domain.model.BiDatasetField;
import com.bluewhale.bi.domain.model.BiDatasource;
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
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 抽取用例测试：模式校验、增量幂等窗口、全量覆盖、失败留痕与对账口径。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class BiExtractServiceImplTest {

    /** 测试租户 */
    private static final long TENANT_ID = 1L;

    /** 数据集主键 */
    private static final long DATASET_ID = 1001L;

    /** 宽表名 */
    private static final String TABLE = "bi_ext_1001_sales_fact";

    @Mock
    private BiExtractTaskRepository taskRepository;

    @Mock
    private BiExtractRunRepository runRepository;

    @Mock
    private BiExtractCheckRepository checkRepository;

    @Mock
    private BiDatasetRepository datasetRepository;

    @Mock
    private BiDatasetFieldRepository fieldRepository;

    @Mock
    private BiDatasourceRepository datasourceRepository;

    @Mock
    private BiSecretCipher secretCipher;

    @Mock
    private BiQueryEngine queryEngine;

    @Mock
    private BiExtractStore extractStore;

    @InjectMocks
    private BiExtractServiceImpl extractService;

    @BeforeEach
    void setUp() {
        TenantContext.set(TENANT_ID);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("直连数据集不能创建抽取任务")
    void shouldRejectDirectDataset() {
        BiDataset dataset = dataset("DIRECT");
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset));

        BizException exception = assertThrows(BizException.class,
                () -> extractService.create(command("INCREMENT", "updated_at")));
        assertEquals(BiErrorCode.EXTRACT_DATASET_REQUIRED, exception.getCode());
    }

    @Test
    @DisplayName("水位字段不在字段清单内时拒绝创建")
    void shouldRejectUnknownWatermark() {
        BiDataset dataset = dataset("EXTRACT");
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset));
        when(taskRepository.findByDatasetId(DATASET_ID)).thenReturn(Optional.empty());
        when(fieldRepository.listByDatasetId(DATASET_ID)).thenReturn(fields());

        BizException exception = assertThrows(BizException.class,
                () -> extractService.create(command("INCREMENT", "missing_col")));
        assertEquals(BiErrorCode.EXTRACT_WATERMARK_FIELD_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("增量运行先删窗口再写入，并把水位推进到本批最大水位")
    void shouldRunIncrementIdempotently() {
        BiExtractTask task = task("INCREMENT", "2026-12-01 00:00:00");
        BiDataset dataset = dataset("EXTRACT");
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset));
        when(fieldRepository.listByDatasetId(DATASET_ID)).thenReturn(fields());
        when(datasourceRepository.findById(2001L)).thenReturn(Optional.of(datasource()));
        when(secretCipher.decrypt(anyString())).thenReturn("pwd");
        when(queryEngine.query(any(), anyString(), anyString(), anyList(), anyInt()))
                .thenReturn(result(rows()));
        when(extractStore.insertBatch(eq(TABLE), anyList(), anyList())).thenReturn(2);

        ExtractRunView view = extractService.run(10L);

        verify(extractStore).deleteSince(TABLE, "tenant_id", TENANT_ID, "updated_at",
                "2026-12-01 00:00:00");
        verify(extractStore, never()).deleteAll(anyString(), anyString(), anyLong());
        assertEquals(2L, view.getWrittenRows());
        assertEquals("SUCCESS", view.getStatus());
        assertEquals("2026-12-03 09:00:00", task.getLastWatermark());
    }

    @Test
    @DisplayName("全量运行先清空租户数据，写入后不保留水位")
    void shouldRunFullMode() {
        BiExtractTask task = task("FULL", null);
        BiDataset dataset = dataset("EXTRACT");
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset));
        when(fieldRepository.listByDatasetId(DATASET_ID)).thenReturn(fields());
        when(datasourceRepository.findById(2001L)).thenReturn(Optional.of(datasource()));
        when(secretCipher.decrypt(anyString())).thenReturn("pwd");
        when(queryEngine.query(any(), anyString(), anyString(), anyList(), anyInt()))
                .thenReturn(result(rows()));
        when(extractStore.insertBatch(eq(TABLE), anyList(), anyList())).thenReturn(2);

        ExtractRunView view = extractService.run(10L);

        verify(extractStore).deleteAll(TABLE, "tenant_id", TENANT_ID);
        verify(extractStore, never()).deleteSince(anyString(), anyString(), anyLong(), anyString(),
                anyString());
        assertEquals(2L, view.getWrittenRows());
        assertNull(task.getLastWatermark());
    }

    @Test
    @DisplayName("写入失败时保留失败原因并向上抛出")
    void shouldRecordFailure() {
        BiExtractTask task = task("INCREMENT", "2026-12-01 00:00:00");
        BiDataset dataset = dataset("EXTRACT");
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset));
        when(fieldRepository.listByDatasetId(DATASET_ID)).thenReturn(fields());
        when(datasourceRepository.findById(2001L)).thenReturn(Optional.of(datasource()));
        when(secretCipher.decrypt(anyString())).thenReturn("pwd");
        when(queryEngine.query(any(), anyString(), anyString(), anyList(), anyInt()))
                .thenReturn(result(rows()));
        when(extractStore.insertBatch(eq(TABLE), anyList(), anyList()))
                .thenThrow(BiErrorCode.exception(BiErrorCode.EXTRACT_RUN_FAILED, "写宽表失败"));

        BizException exception = assertThrows(BizException.class, () -> extractService.run(10L));

        assertTrue(exception.getMessage().contains("写宽表失败"));
        assertEquals("FAILED", task.getLastStatus());
        assertTrue(task.getLastError().contains("写宽表失败"));
        ArgumentCaptor<BiExtractRun> captor = ArgumentCaptor.forClass(BiExtractRun.class);
        verify(runRepository).insert(captor.capture());
        assertEquals("FAILED", captor.getValue().getStatus());
    }

    @Test
    @DisplayName("对账按水位上界比对行数与度量合计")
    void shouldCheckCountAndSum() {
        BiExtractTask task = task("INCREMENT", "2026-12-03 09:00:00");
        BiDataset dataset = dataset("EXTRACT");
        when(taskRepository.findById(10L)).thenReturn(Optional.of(task));
        when(datasetRepository.findById(DATASET_ID)).thenReturn(Optional.of(dataset));
        when(fieldRepository.listByDatasetId(DATASET_ID)).thenReturn(fields());
        when(datasourceRepository.findById(2001L)).thenReturn(Optional.of(datasource()));
        when(secretCipher.decrypt(anyString())).thenReturn("pwd");
        when(queryEngine.query(any(), anyString(), anyString(), anyList(), anyInt()))
                .thenReturn(result(List.of(List.of(2L))))
                .thenReturn(result(List.of(List.of(2L, new BigDecimal("30.00")))));
        when(extractStore.countRows(TABLE, "tenant_id", TENANT_ID)).thenReturn(2L);
        when(extractStore.sumColumn(TABLE, "tenant_id", TENANT_ID, "amount"))
                .thenReturn(new BigDecimal("30"));

        ExtractCheckView view = extractService.check(10L);

        assertTrue(view.isMatched());
        assertEquals(2L, view.getSourceRows());
        assertEquals(new BigDecimal("30"), view.getTargetSum());
        verify(checkRepository).insert(any());
    }

    @Test
    @DisplayName("数据集保存后自动生成宽表名与全量任务")
    void shouldSyncTaskForExtractDataset() {
        BiDataset dataset = dataset("EXTRACT");
        dataset.setId(DATASET_ID);
        dataset.setCode("sales-fact");
        when(taskRepository.findByDatasetId(DATASET_ID)).thenReturn(Optional.empty());
        when(extractStore.ensureTable(eq(TABLE), anyList(), eq("tenant_id"), isNull()))
                .thenReturn(BiExtractStore.EnsureResult.CREATED);

        extractService.syncForDataset(dataset, fields(), null);

        assertEquals(TABLE, dataset.getExtractTable());
        ArgumentCaptor<BiExtractTask> captor = ArgumentCaptor.forClass(BiExtractTask.class);
        verify(taskRepository).insert(captor.capture());
        assertEquals("FULL", captor.getValue().getExtractMode());
        assertEquals(TABLE, captor.getValue().getExtractTable());
    }

    /**
     * 构造保存命令。
     *
     * @param mode 抽取模式
     * @param watermark 水位字段
     * @return 命令
     */
    private ExtractTaskSaveCommand command(String mode, String watermark) {
        ExtractTaskSaveCommand command = new ExtractTaskSaveCommand();
        command.setDatasetId(DATASET_ID);
        command.setExtractMode(mode);
        command.setWatermarkField(watermark);
        command.setBatchSize(100);
        return command;
    }

    /**
     * 构造数据集。
     *
     * @param sourceMode 取数模式
     * @return 数据集
     */
    private BiDataset dataset(String sourceMode) {
        BiDataset dataset = new BiDataset();
        dataset.setId(DATASET_ID);
        dataset.setCode("sales-fact");
        dataset.setName("销售事实");
        dataset.setDatasourceId(2001L);
        dataset.setSourceMode(sourceMode);
        dataset.setExtractTable("EXTRACT".equals(sourceMode) ? TABLE : null);
        dataset.setTenantColumn("tenant_id");
        dataset.setSqlText("SELECT tenant_id, amount, updated_at FROM v_erp_bi_sales");
        return dataset;
    }

    /**
     * 构造抽取任务。
     *
     * @param mode 模式
     * @param watermark 当前水位
     * @return 任务
     */
    private BiExtractTask task(String mode, String watermark) {
        BiExtractTask task = new BiExtractTask();
        task.setId(10L);
        task.setDatasetId(DATASET_ID);
        task.setExtractMode(mode);
        task.setWatermarkField("INCREMENT".equals(mode) ? "updated_at" : null);
        task.setLastWatermark(watermark);
        task.setExtractTable(TABLE);
        task.setBatchSize(100);
        task.setStatus(1);
        return task;
    }

    /**
     * 构造字段。
     *
     * @return 字段列表
     */
    private List<BiDatasetField> fields() {
        List<BiDatasetField> fields = new ArrayList<>();
        fields.add(field("tenant_id", DatasetFieldType.DIMENSION, "BIGINT"));
        fields.add(field("amount", DatasetFieldType.MEASURE, "DECIMAL"));
        fields.add(field("updated_at", DatasetFieldType.TIME, "DATETIME"));
        return fields;
    }

    /**
     * 构造字段。
     *
     * @param key 字段键
     * @param type 角色
     * @param sqlType 类型
     * @return 字段
     */
    private BiDatasetField field(String key, DatasetFieldType type, String sqlType) {
        BiDatasetField field = new BiDatasetField();
        field.setFieldKey(key);
        field.setFieldLabel(key);
        field.setFieldType(type);
        field.setSqlType(sqlType);
        return field;
    }

    /**
     * 构造数据源。
     *
     * @return 数据源
     */
    private BiDatasource datasource() {
        BiDatasource datasource = new BiDatasource();
        datasource.setId(2001L);
        datasource.setPasswordCipher("cipher");
        datasource.setDialect("MYSQL");
        return datasource;
    }

    /**
     * 构造查询结果。
     *
     * @param rows 行
     * @return 结果
     */
    private BiQueryResult result(List<List<Object>> rows) {
        BiQueryResult result = new BiQueryResult();
        result.setRows(rows);
        result.setColumns(List.of());
        return result;
    }

    /**
     * 构造源库行。
     *
     * @return 行
     */
    private List<List<Object>> rows() {
        List<List<Object>> rows = new ArrayList<>();
        rows.add(List.of(1L, new BigDecimal("10"), LocalDateTime.of(2026, 12, 2, 8, 0)));
        rows.add(List.of(1L, new BigDecimal("20"), LocalDateTime.of(2026, 12, 3, 9, 0)));
        return rows;
    }
}
