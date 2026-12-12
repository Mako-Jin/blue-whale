package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.service.BiChartService;
import com.bluewhale.bi.application.support.BiQueryRouter;
import com.bluewhale.bi.application.support.BiScopeSupport;
import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.integration.BiFilePort;
import com.bluewhale.bi.domain.model.BiExportTask;
import com.bluewhale.bi.domain.repository.BiDatasetFieldRepository;
import com.bluewhale.bi.domain.repository.BiDatasetRepository;
import com.bluewhale.bi.domain.repository.BiDatasourceRepository;
import com.bluewhale.bi.domain.repository.BiExportTaskRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * 导出保留期清理单测：开关、文件先删与单条失败不拖垮整批。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class BiExportServiceImplTest {

    @Mock
    private BiExportTaskRepository repository;

    @Mock
    private BiChartService chartService;

    @Mock
    private BiDatasetRepository datasetRepository;

    @Mock
    private BiDatasetFieldRepository fieldRepository;

    @Mock
    private BiDatasourceRepository datasourceRepository;

    @Mock
    private BiQueryRouter queryRouter;

    @Mock
    private BiScopeSupport scopeSupport;

    @Mock
    private BiFilePort filePort;

    @Mock
    private ThreadPoolTaskExecutor executor;

    private final BiProperties properties = new BiProperties();

    private BiExportServiceImpl exportService;

    @BeforeEach
    void setUp() {
        properties.getExport().setRetentionDays(30);
        properties.getExport().setPurgeBatchSize(200);
        exportService = new BiExportServiceImpl(repository, chartService, datasetRepository,
                fieldRepository, datasourceRepository, queryRouter, scopeSupport, filePort,
                properties, executor);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("保留期为 0 时不做任何清理（本地联调关闭保留期）")
    void shouldSkipWhenRetentionDisabled() {
        properties.getExport().setRetentionDays(0);
        assertEquals(0, exportService.purgeExpired());
        verifyNoInteractions(repository, filePort);
    }

    @Test
    @DisplayName("到期任务先删文件再删记录，返回清理条数")
    void shouldDeleteFileThenRecord() {
        when(repository.listExpired(any(LocalDateTime.class), eq(200)))
                .thenReturn(List.of(task(1001L, 11L), task(1002L, 12L)));
        assertEquals(2, exportService.purgeExpired());
        verify(filePort).delete(11L);
        verify(filePort).delete(12L);
        verify(repository).deleteById(1001L);
        verify(repository).deleteById(1002L);
    }

    @Test
    @DisplayName("无文件的任务只删记录；单条删文件失败不拖垮整批")
    void shouldContinueWhenSingleTaskFails() {
        BiExportTask withoutFile = task(2001L, null);
        BiExportTask broken = task(2002L, 21L);
        BiExportTask healthy = task(2003L, 22L);
        when(repository.listExpired(any(LocalDateTime.class), eq(200)))
                .thenReturn(List.of(withoutFile, broken, healthy));
        doThrow(new BizException(500, "file delete failed"))
                .when(filePort).delete(21L);

        assertEquals(2, exportService.purgeExpired());
        verify(repository).deleteById(2001L);
        verify(repository, never()).deleteById(2002L);
        verify(repository).deleteById(2003L);
        verify(filePort).delete(22L);
    }

    /**
     * 构造到期任务。
     *
     * @param id 主键
     * @param fileId 文件ID（可空）
     * @return 导出任务
     */
    private BiExportTask task(Long id, Long fileId) {
        BiExportTask task = new BiExportTask();
        task.setId(id);
        task.setTenantId(1L);
        task.setStatus(BiExportTask.STATUS_SUCCESS);
        task.setFileId(fileId);
        task.setFinishedAt(LocalDateTime.now().minusDays(31));
        return task;
    }
}
