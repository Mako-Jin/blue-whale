package com.bluewhale.file.service.impl;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.domain.event.DomainEvent;
import com.bluewhale.common.domain.event.publisher.DomainEventPublisher;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.file.config.FileProperties;
import com.bluewhale.file.domain.file.aggregate.FileAssetAggregate;
import com.bluewhale.file.domain.file.event.FileAssetDomainEvent;
import com.bluewhale.file.domain.model.FileAssetPage;
import com.bluewhale.file.domain.model.FileAssetQuery;
import com.bluewhale.file.domain.model.FileRecyclePage;
import com.bluewhale.file.domain.model.FileRecycleQuery;
import com.bluewhale.file.domain.file.repository.FileAssetRepository;
import com.bluewhale.file.domain.file.repository.FileLibraryStatQuery;
import com.bluewhale.file.domain.model.vo.FileStatus;
import com.bluewhale.file.domain.model.vo.StorageQuota;
import com.bluewhale.file.domain.storage.ChunkUploadMetadata;
import com.bluewhale.file.domain.storage.ChunkUploadSessionId;
import com.bluewhale.file.domain.storage.ChunkUploadStore;
import com.bluewhale.file.domain.storage.FileStorage;
import com.bluewhale.file.domain.storage.MergedChunkUpload;
import com.bluewhale.file.domain.storage.StoragePluginCatalog;
import com.bluewhale.file.metrics.FileMetrics;
import com.bluewhale.file.model.UploadContent;
import com.bluewhale.file.model.UploadLimits;
import com.bluewhale.file.model.command.ChunkUploadCompleteCommand;
import com.bluewhale.file.model.command.ChunkUploadInitCommand;
import com.bluewhale.file.model.command.FileBatchDeleteCommand;
import com.bluewhale.file.model.command.RapidUploadCommand;
import com.bluewhale.file.model.command.UploadFileCommand;
import com.bluewhale.file.model.query.FileChangesQuery;
import com.bluewhale.file.model.query.FilePageQuery;
import com.bluewhale.file.model.query.FileRecyclePageQuery;
import com.bluewhale.file.model.result.ChunkUploadInitResult;
import com.bluewhale.file.model.result.FileBatchDeleteResult;
import com.bluewhale.file.model.result.FileBucketQuotaResult;
import com.bluewhale.file.model.result.FileChangeResult;
import com.bluewhale.file.model.result.FileInfoResult;
import com.bluewhale.file.model.result.FilePresignedResult;
import com.bluewhale.file.model.result.FileQuotaResult;
import com.bluewhale.file.model.result.FileRapidUploadResult;
import com.bluewhale.file.model.result.FileRecycleResult;
import com.bluewhale.file.model.result.FileUploadResult;
import com.bluewhale.file.model.result.FileVersionResult;
import com.bluewhale.file.service.TenantQuotaService;
import com.bluewhale.file.service.support.FileContentPolicy;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.util.DigestUtils;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link FileInfoServiceImpl} 上传落元数据、超限拒绝、下载缺失、分页条件、预签名与分片上传单元测试。
 *
 * @author BlueWhale
 */
class FileInfoServiceImplTest {

    private static final int PARAM_ERROR_CODE = 400;
    private static final int NOT_FOUND_CODE = 404;
    private static final long UPLOADER_ID = 9L;

    /** 分片测试用的分片大小：10 字节 */
    private static final long TEST_CHUNK_SIZE = 10L;

    private final FileAssetRepository fileAssetRepository = mock(FileAssetRepository.class);

    private final FileLibraryStatQuery fileLibraryStatQuery = mock(FileLibraryStatQuery.class);

    private final TenantQuotaService tenantQuotaService = mock(TenantQuotaService.class);

    private final FileStorage fileStorage = mock(FileStorage.class);

    private final FileProperties fileProperties = new FileProperties();

    private final FileContentPolicy fileContentPolicy = new FileContentPolicy(fileProperties);

    private final ChunkUploadStore chunkUploadStore = new InMemoryChunkUploadStore();

    private final StoragePluginCatalog storagePluginCatalog = mock(StoragePluginCatalog.class);

    private final FileMetrics fileMetrics =
            new FileMetrics(new SimpleMeterRegistry(), chunkUploadStore, storagePluginCatalog);

    /** 按发布顺序记录应用层发布的领域事件 */
    private final List<DomainEvent> publishedEvents = new ArrayList<>();

    private final DomainEventPublisher domainEventPublisher = publishedEvents::add;

    private final FileInfoServiceImpl fileInfoService = new FileInfoServiceImpl(fileAssetRepository,
            fileLibraryStatQuery, tenantQuotaService, fileStorage, chunkUploadStore, fileProperties,
            fileContentPolicy, storagePluginCatalog, fileMetrics, domainEventPublisher);

    /**
     * 设置较小分片大小，并让仓储保存回填入参聚合。
     */
    @BeforeEach
    void setUp() {
        fileProperties.setChunkSizeBytes(TEST_CHUNK_SIZE);
        // 未显式覆盖时按全局配置生效，保持既有配额用例语义
        when(tenantQuotaService.effectiveTenantBytes())
                .thenAnswer(invocation -> fileProperties.getQuota().getTenantBytes());
        when(tenantQuotaService.effectiveBucketBytes())
                .thenAnswer(invocation -> fileProperties.getQuota().getBucketBytes());
        when(storagePluginCatalog.activeType()).thenReturn("local");
        when(fileAssetRepository.save(any(FileAssetAggregate.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(fileAssetRepository.saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    /**
     * 构造仅启用个人维度的配额
     *
     * @param userBytes 个人配额字节数
     * @return 配额值对象
     */
    private static StorageQuota userQuota(long userBytes) {
        return new StorageQuota(userBytes, 0L, 0L);
    }

    /**
     * 构造上传内容：内容、原始文件名与 MIME 类型。
     *
     * @param content 文件内容
     * @param originalName 原始文件名
     * @return 应用层上传内容
     */
    private static UploadContent uploadContent(byte[] content, String originalName) {
        return new UploadContent(originalName, "application/pdf", content);
    }

    /**
     * 构造分片上传内容：仅承载分片字节。
     *
     * @param content 分片内容
     * @return 应用层上传内容
     */
    private static UploadContent chunkPart(byte[] content) {
        return new UploadContent(null, null, content);
    }

    /**
     * 构造上传命令（使用全局默认上限）。
     *
     * @param content 上传内容
     * @param bucket 目标桶，可为 {@code null}
     * @param uploaderId 上传用户 ID，可为 {@code null}
     * @return 上传命令
     */
    private static UploadFileCommand uploadCommand(UploadContent content, String bucket, Long uploaderId) {
        return new UploadFileCommand(content, bucket, uploaderId, null);
    }

    /**
     * 构造上传命令（指定生效上限）。
     *
     * @param content 上传内容
     * @param bucket 目标桶，可为 {@code null}
     * @param uploaderId 上传用户 ID，可为 {@code null}
     * @param limits 生效上限
     * @return 上传命令
     */
    private static UploadFileCommand uploadCommand(UploadContent content, String bucket, Long uploaderId,
                                                   UploadLimits limits) {
        return new UploadFileCommand(content, bucket, uploaderId, limits);
    }

    /**
     * 构造分片上传初始化命令（使用全局默认上限、新建会话）。
     *
     * @param fileName 原始文件名
     * @param size 文件总字节数
     * @return 初始化命令
     */
    private static ChunkUploadInitCommand initCommand(String fileName, long size) {
        return initCommand(fileName, size, null, null);
    }

    /**
     * 构造分片上传初始化命令（指定生效上限、新建会话）。
     *
     * @param fileName 原始文件名
     * @param size 文件总字节数
     * @param limits 生效上限
     * @return 初始化命令
     */
    private static ChunkUploadInitCommand initCommand(String fileName, long size, UploadLimits limits) {
        return initCommand(fileName, size, null, limits);
    }

    /**
     * 构造分片上传初始化命令。
     *
     * @param fileName 原始文件名
     * @param size 文件总字节数
     * @param uploadId 续传会话 ID，可为 {@code null}
     * @param limits 生效上限，可为 {@code null}
     * @return 初始化命令
     */
    private static ChunkUploadInitCommand initCommand(String fileName, long size, String uploadId,
                                                      UploadLimits limits) {
        return new ChunkUploadInitCommand(fileName, "video/mp4", size, null, uploadId, limits);
    }

    /**
     * 构造分片上传完成命令。
     *
     * @param uploadId 上传会话 ID
     * @param fileName 原始文件名
     * @param size 文件总字节数
     * @param uploaderId 上传用户 ID，可为 {@code null}
     * @param limits 生效上限，可为 {@code null}
     * @return 完成命令
     */
    private static ChunkUploadCompleteCommand completeCommand(String uploadId, String fileName, long size,
                                                              Long uploaderId, UploadLimits limits) {
        return new ChunkUploadCompleteCommand(uploadId, fileName, size, null, uploaderId, limits);
    }

    /**
     * 构造秒传命令。
     *
     * @param fileName 原始文件名
     * @param md5 文件 MD5
     * @param size 文件字节数
     * @param contentType MIME 类型，可为 {@code null}
     * @return 秒传命令
     */
    private static RapidUploadCommand rapidCommand(String fileName, String md5, long size, String contentType) {
        return new RapidUploadCommand(fileName, md5, size, contentType, UPLOADER_ID, null);
    }

    /**
     * 构造命中的既有文件聚合（秒传复用来源）。
     *
     * @param size 文件字节数
     * @return 文件资产聚合根
     */
    private static FileAssetAggregate existingFile(long size) {
        return FileAssetAggregate.reconstitute(11L, "stored.pdf", "origin.pdf", "bluewhale",
                "2026/10/19/stored.pdf", size, "application/pdf",
                "d41d8cd98f00b204e9800998ecf8427e", FileStatus.NORMAL, null, false,
                LocalDateTime.of(2026, 10, 19, 10, 0), LocalDateTime.of(2026, 10, 19, 10, 0), "local");
    }

    /**
     * 构造指定状态的文件聚合。
     *
     * @param id 主键
     * @param status 文件状态
     * @return 文件资产聚合根
     */
    private static FileAssetAggregate fileWithStatus(long id, FileStatus status) {
        return FileAssetAggregate.reconstitute(id, null, "locked.pdf", "bluewhale", "2026/10/24/locked.pdf",
                12L, "application/pdf", null, status, UPLOADER_ID, false,
                LocalDateTime.of(2026, 10, 24, 9, 0), LocalDateTime.of(2026, 10, 24, 9, 0), "local");
    }

    /**
     * 构造带版本归属的文件聚合。
     *
     * @param id 主键
     * @param parentId 版本组根文件 ID；根版本为 {@code null}
     * @param version 版本号
     * @param status 文件状态
     * @return 文件资产聚合根
     */
    private static FileAssetAggregate fileWithVersion(long id, Long parentId, int version, FileStatus status) {
        return FileAssetAggregate.reconstitute(id, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/25/a.txt", 12L, "text/plain", null, status, UPLOADER_ID, false,
                LocalDateTime.of(2026, 10, 25, 9, 0), LocalDateTime.of(2026, 10, 25, 9, 0), "local",
                parentId, version);
    }

    private static FileAssetAggregate deletedVersion(long id, long parentId, int version) {
        return FileAssetAggregate.reconstitute(id, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/25/a.txt", 12L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, true,
                LocalDateTime.of(2026, 10, 25, 9, 0), LocalDateTime.of(2026, 10, 25, 9, 0), "local",
                parentId, version);
    }

    @Test
    @DisplayName("upload：写入存储并登记元数据（默认桶 + MD5 + 日期目录对象键）")
    void shouldUploadAndPersistMetadata() throws IOException {
        byte[] content = "report-body".getBytes(StandardCharsets.UTF_8);
        UploadContent file = uploadContent(content, "report.pdf");
        TenantContext.set(1L);
        try {
            FileUploadResult result = fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID));

            assertEquals("report.pdf", result.originalName());
            assertEquals("bluewhale", result.bucket());
            assertEquals((long) content.length, result.fileSize());
            assertEquals(DigestUtils.md5DigestAsHex(content), result.md5());
            assertTrue(result.objectKey().startsWith("tenants/1/"
                    + LocalDate.now().format(DateTimeFormatter.ofPattern("yyyy/MM/dd")) + "/"));
            assertTrue(result.objectKey().endsWith(".pdf"));
            assertTrue(result.fileName().endsWith(".pdf"));
            verify(fileStorage).store(eq("bluewhale"), eq(result.objectKey()), any(InputStream.class));
            ArgumentCaptor<FileAssetAggregate> captor = ArgumentCaptor.forClass(FileAssetAggregate.class);
            verify(fileAssetRepository).saveWithQuotaCheck(captor.capture(), eq(userQuota(fileProperties.getQuotaBytes())));
            FileAssetAggregate saved = captor.getValue();
            assertEquals(UPLOADER_ID, saved.getUploaderId());
            assertEquals(FileStatus.NORMAL, saved.getStatus());
            assertEquals("bluewhale", saved.getBucket());
            assertEquals("local", saved.getStorageType());
            assertTrue(saved.getFileName().endsWith(".pdf"));
        } finally {
            TenantContext.clear();
        }
    }

    @Test
    @DisplayName("upload：超过最大字节数抛参数错误且不落库、不写存储")
    void shouldRejectOversizeUpload() throws IOException {
        fileProperties.setMaxSizeBytes(10L);
        UploadContent file = uploadContent(new byte[100], "big.bin");

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.upload(uploadCommand(file, null, null)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        verify(fileStorage, never()).store(any(), any(), any());
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
    }

    @Test
    @DisplayName("upload：内容为可执行文件时拒绝且不写存储、不落库")
    void shouldRejectExecutableContent() {
        UploadContent file = uploadContent("MZ-fake-binary".getBytes(StandardCharsets.US_ASCII), "readme.txt");

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("禁止上传可执行文件"));
        verify(fileStorage, never()).store(any(), any(), any());
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
    }

    @Test
    @DisplayName("upload：内容为 ZIP 但扩展名为 pdf 时按扩展名不匹配拒绝")
    void shouldRejectMismatchedExtension() {
        byte[] zip = "PK\u0003\u0004data".getBytes(StandardCharsets.ISO_8859_1);
        UploadContent file = uploadContent(zip, "report.pdf");

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("文件内容与扩展名不匹配"));
        verify(fileStorage, never()).store(any(), any(), any());
    }

    @Test
    @DisplayName("openContent：文件不存在抛 NOT_FOUND")
    void shouldThrowWhenDownloadMissing() {
        when(fileAssetRepository.findById(99L)).thenReturn(Optional.empty());

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.openContent(99L, UPLOADER_ID, false));

        assertEquals(NOT_FOUND_CODE, ex.getCode());
        verify(fileStorage, never()).load(any(), any(), any());
    }

    @Test
    @DisplayName("downloadBatch：按可见性打包为 ZIP，同名条目自动去重")
    void shouldDownloadBatchAsZip() throws IOException {
        when(fileAssetRepository.findById(7L))
                .thenReturn(Optional.of(fileWithVersion(7L, null, 1, FileStatus.NORMAL)));
        when(fileAssetRepository.findById(8L))
                .thenReturn(Optional.of(fileWithVersion(8L, null, 1, FileStatus.NORMAL)));
        when(fileStorage.load(any(), any(), any()))
                .thenAnswer(invocation -> new ByteArrayInputStream("body".getBytes(StandardCharsets.UTF_8)));
        ByteArrayOutputStream out = new ByteArrayOutputStream();

        fileInfoService.downloadBatch(List.of(7L, 8L), UPLOADER_ID, false, out);

        Map<String, String> entries = new HashMap<>();
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(out.toByteArray()),
                StandardCharsets.UTF_8)) {
            ZipEntry entry;
            while ((entry = zip.getNextEntry()) != null) {
                entries.put(entry.getName(), new String(zip.readAllBytes(), StandardCharsets.UTF_8));
            }
        }
        assertEquals(2, entries.size());
        assertEquals("body", entries.get("a.txt"));
        assertEquals("body", entries.get("a(2).txt"));
        verify(fileStorage, times(2)).load(eq("bluewhale"), any(), any());
    }

    @Test
    @DisplayName("downloadBatch：空列表或超过上限按参数错误拒绝")
    void shouldRejectInvalidBatchSize() {
        ByteArrayOutputStream out = new ByteArrayOutputStream();

        BizException empty = assertThrows(BizException.class,
                () -> fileInfoService.downloadBatch(List.of(), UPLOADER_ID, false, out));
        BizException oversized = assertThrows(BizException.class,
                () -> fileInfoService.downloadBatch(Collections.nCopies(51, 7L), UPLOADER_ID, false, out));

        assertEquals(PARAM_ERROR_CODE, empty.getCode());
        assertEquals(PARAM_ERROR_CODE, oversized.getCode());
        verify(fileStorage, never()).load(any(), any(), any());
    }

    @Test
    @DisplayName("downloadBatch：任一文件不可见时整体失败且不写出任何字节")
    void shouldFailFastWhenAnyFileInvisible() {
        when(fileAssetRepository.findById(7L))
                .thenReturn(Optional.of(fileWithVersion(7L, null, 1, FileStatus.NORMAL)));
        when(fileAssetRepository.findById(9L)).thenReturn(Optional.empty());
        ByteArrayOutputStream out = new ByteArrayOutputStream();

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.downloadBatch(List.of(7L, 9L), UPLOADER_ID, false, out));

        assertEquals(NOT_FOUND_CODE, ex.getCode());
        assertEquals(0, out.size());
        verify(fileStorage, never()).load(any(), any(), any());
    }

    @Test
    @DisplayName("getDetail：跨租户按不存在处理，避免泄露文件是否存在")
    void shouldHideCrossTenantFile() {
        when(fileAssetRepository.findById(5L)).thenReturn(Optional.of(FileAssetAggregate.reconstitute(5L, "a.txt",
                "a.txt", "bluewhale", "tenants/2/2026/10/24/a.txt", 3L, "text/plain", null,
                FileStatus.NORMAL, null, false, LocalDateTime.now(), LocalDateTime.now(), null)));
        TenantContext.set(1L);
        try {
            BizException ex = assertThrows(BizException.class,
                    () -> fileInfoService.getDetail(5L, UPLOADER_ID, false));

            assertEquals(NOT_FOUND_CODE, ex.getCode());
        } finally {
            TenantContext.clear();
        }
    }

    @Test
    @DisplayName("getDetail：他人文件按不存在处理，持有管理权限可访问")
    void shouldHideOtherUploaderFileUnlessManage() {
        FileAssetAggregate others = FileAssetAggregate.reconstitute(5L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/24/a.txt", 3L, "text/plain", null, FileStatus.NORMAL, 8L, false,
                LocalDateTime.now(), LocalDateTime.now(), null);
        when(fileAssetRepository.findById(5L)).thenReturn(Optional.of(others));
        TenantContext.set(1L);
        try {
            BizException ex = assertThrows(BizException.class,
                    () -> fileInfoService.getDetail(5L, UPLOADER_ID, false));
            assertEquals(NOT_FOUND_CODE, ex.getCode());

            FileInfoResult managed = fileInfoService.getDetail(5L, UPLOADER_ID, true);
            assertEquals(Long.valueOf(8L), managed.uploaderId());
        } finally {
            TenantContext.clear();
        }
    }

    @Test
    @DisplayName("getDetail：服务间上传（上传者为空）仅管理视角可见")
    void shouldHideServiceUploadFromNormalUser() {
        FileAssetAggregate serviceUpload = FileAssetAggregate.reconstitute(6L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/24/a.txt", 3L, "text/plain", null, FileStatus.NORMAL, null, false,
                LocalDateTime.now(), LocalDateTime.now(), null);
        when(fileAssetRepository.findById(6L)).thenReturn(Optional.of(serviceUpload));
        TenantContext.set(1L);
        try {
            BizException ex = assertThrows(BizException.class,
                    () -> fileInfoService.getDetail(6L, UPLOADER_ID, false));
            assertEquals(NOT_FOUND_CODE, ex.getCode());

            assertNull(fileInfoService.getDetail(6L, UPLOADER_ID, true).uploaderId());
        } finally {
            TenantContext.clear();
        }
    }

    @Test
    @DisplayName("page：持有管理权限时不按上传者过滤，可查看全租户文件")
    void shouldPageAllTenantsFilesWhenManage() {
        when(fileAssetRepository.page(any(FileAssetQuery.class)))
                .thenReturn(new FileAssetPage(List.of(), 0L, 1L, 10L));

        fileInfoService.page(new FilePageQuery(1L, 10L, null, null, null, null, UPLOADER_ID, true, false));

        ArgumentCaptor<FileAssetQuery> captor = ArgumentCaptor.forClass(FileAssetQuery.class);
        verify(fileAssetRepository).page(captor.capture());
        assertNull(captor.getValue().uploaderId());
    }

    @Test
    @DisplayName("page：按条件调用仓储分页并映射结果")
    void shouldPageWithConditions() {
        FileAssetAggregate asset = FileAssetAggregate.reconstitute(1L, "a.pdf", "报告.pdf", "bluewhale",
                "2026/10/19/a.pdf", 10L, "application/pdf", null, FileStatus.NORMAL, null, false,
                LocalDateTime.of(2026, 10, 19, 10, 0), LocalDateTime.of(2026, 10, 19, 10, 0), null);
        when(fileAssetRepository.page(any(FileAssetQuery.class)))
                .thenReturn(new FileAssetPage(List.of(asset), 1L, 1L, 10L));

        FilePageQuery query = new FilePageQuery(1L, 10L, "报告", "bluewhale", null, null, UPLOADER_ID, false, false);
        PageResult<FileInfoResult> result = fileInfoService.page(query);

        assertEquals(1L, result.getTotal());
        assertEquals(1, result.getRecords().size());
        assertEquals("报告.pdf", result.getRecords().get(0).originalName());
        assertNotNull(result.getRecords().get(0).objectKey());
        ArgumentCaptor<FileAssetQuery> captor = ArgumentCaptor.forClass(FileAssetQuery.class);
        verify(fileAssetRepository).page(captor.capture());
        assertEquals("报告", captor.getValue().originalName());
        assertEquals("bluewhale", captor.getValue().bucket());
        assertEquals(Long.valueOf(UPLOADER_ID), captor.getValue().uploaderId());
        assertEquals(10L, captor.getValue().size());
    }

    @Test
    @DisplayName("page：onlyMine=true 时持管理权限也只查本人上传的文件")
    void shouldPageOnlyMineWhenManageAndOnlyMine() {
        when(fileAssetRepository.page(any(FileAssetQuery.class)))
                .thenReturn(new FileAssetPage(List.of(), 0L, 1L, 10L));

        fileInfoService.page(new FilePageQuery(1L, 10L, null, null, null, null, UPLOADER_ID, true, true));

        ArgumentCaptor<FileAssetQuery> captor = ArgumentCaptor.forClass(FileAssetQuery.class);
        verify(fileAssetRepository).page(captor.capture());
        assertEquals(Long.valueOf(UPLOADER_ID), captor.getValue().uploaderId());
    }

    @Test
    @DisplayName("presignedUrl：默认 600 秒并回传存储生成的 URL")
    void shouldPresignWithDefaultExpiry() {
        FileAssetAggregate asset = fileWithStatus(5L, FileStatus.NORMAL);
        when(fileAssetRepository.findById(5L)).thenReturn(Optional.of(asset));
        when(fileStorage.presignedDownloadUrl("bluewhale", "2026/10/24/locked.pdf", 600, "local"))
                .thenReturn("http://127.0.0.1:9000/bluewhale/2026/10/24/locked.pdf?sign=x");

        FilePresignedResult result = fileInfoService.presignedUrl(5L, null, UPLOADER_ID, false);

        assertEquals("http://127.0.0.1:9000/bluewhale/2026/10/24/locked.pdf?sign=x", result.url());
        assertEquals(Integer.valueOf(600), result.expiresSeconds());
    }

    @Test
    @DisplayName("presignedUrl：配置 CDN 后返回 CDN 域名且保留签名查询串")
    void shouldRewritePresignedUrlWithCdn() {
        fileProperties.getCdn().setBaseUrl("https://cdn.example.com");
        when(fileAssetRepository.findById(5L)).thenReturn(Optional.of(fileWithStatus(5L, FileStatus.NORMAL)));
        when(fileStorage.presignedDownloadUrl("bluewhale", "2026/10/24/locked.pdf", 600, "local"))
                .thenReturn("http://127.0.0.1:9000/bluewhale/2026/10/24/locked.pdf?sign=x");

        FilePresignedResult result = fileInfoService.presignedUrl(5L, null, UPLOADER_ID, false);

        assertEquals("https://cdn.example.com/bluewhale/2026/10/24/locked.pdf?sign=x", result.url());
    }

    @Test
    @DisplayName("presignedUrl：有效期超过 3600 秒时截断为 3600")
    void shouldClampPresignExpiry() {
        when(fileAssetRepository.findById(5L)).thenReturn(Optional.of(fileWithStatus(5L, FileStatus.NORMAL)));
        when(fileStorage.presignedDownloadUrl("bluewhale", "2026/10/24/locked.pdf", 3600, "local"))
                .thenReturn("http://x");

        FilePresignedResult result = fileInfoService.presignedUrl(5L, 9999, UPLOADER_ID, false);

        assertEquals(Integer.valueOf(3600), result.expiresSeconds());
        verify(fileStorage).presignedDownloadUrl("bluewhale", "2026/10/24/locked.pdf", 3600, "local");
    }

    @Test
    @DisplayName("presignedUrl：local 存储不支持预签名，透传参数错误")
    void shouldRejectPresignWhenStorageUnsupported() {
        when(fileAssetRepository.findById(5L)).thenReturn(Optional.of(fileWithStatus(5L, FileStatus.NORMAL)));
        when(fileStorage.presignedDownloadUrl(anyString(), anyString(), anyInt(), anyString()))
                .thenThrow(new BizException(ErrorCode.PARAM_ERROR.getCode(), "当前存储插件不支持预签名下载"));

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.presignedUrl(5L, 600, UPLOADER_ID, false));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("当前存储插件不支持预签名下载"));
    }

    @Test
    @DisplayName("presignedUrl：启用落盘加密时拒绝预签名，避免返回密文")
    void shouldRejectPresignWhenEncryptionEnabled() {
        fileProperties.getStorage().getEncryption().setEnabled(true);
        when(fileAssetRepository.findById(5L)).thenReturn(Optional.of(fileWithStatus(5L, FileStatus.NORMAL)));

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.presignedUrl(5L, 600, UPLOADER_ID, false));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("加密"));
        verify(fileStorage, never()).presignedDownloadUrl(anyString(), anyString(), anyInt(), anyString());
    }

    @Test
    @DisplayName("分片上传：init → 上传 2 个分片 → complete 合并落存储并写元数据")
    void shouldCompleteChunkUpload() throws IOException {
        ChunkUploadInitResult init = fileInfoService.initChunkUpload(initCommand("video.bin", 12L));

        assertNotNull(init.uploadId());
        assertEquals(TEST_CHUNK_SIZE, init.chunkSize());
        assertEquals(List.of(), init.uploadedIndexes());
        assertEquals(List.of(0), fileInfoService.uploadChunkPart(init.uploadId(), 0,
                chunkPart("hello".getBytes(StandardCharsets.UTF_8))));
        assertEquals(List.of(0, 1), fileInfoService.uploadChunkPart(init.uploadId(), 1,
                chunkPart(" whale!".getBytes(StandardCharsets.UTF_8))));
        assertEquals(List.of(0, 1), fileInfoService.chunkUploadStatus(init.uploadId()));

        byte[][] stored = new byte[1][];
        doAnswer(invocation -> {
            stored[0] = invocation.<InputStream>getArgument(2).readAllBytes();
            return null;
        }).when(fileStorage).store(eq("bluewhale"), anyString(), any(InputStream.class));

        FileUploadResult result = fileInfoService.completeChunkUpload(
                completeCommand(init.uploadId(), "video.bin", 12L, UPLOADER_ID, null));

        byte[] expected = "hello whale!".getBytes(StandardCharsets.UTF_8);
        assertArrayEquals(expected, stored[0]);
        assertEquals("video.bin", result.originalName());
        assertEquals("bluewhale", result.bucket());
        assertEquals(12L, result.fileSize());
        assertEquals("video/mp4", result.contentType());
        assertEquals(DigestUtils.md5DigestAsHex(expected), result.md5());
        assertTrue(result.objectKey().endsWith(".bin"));
        ArgumentCaptor<FileAssetAggregate> captor = ArgumentCaptor.forClass(FileAssetAggregate.class);
        verify(fileAssetRepository).saveWithQuotaCheck(captor.capture(), eq(userQuota(fileProperties.getQuotaBytes())));
        assertEquals(12L, captor.getValue().getFileSize());
        assertEquals(UPLOADER_ID, captor.getValue().getUploaderId());
        assertFalse(sessionExists(init.uploadId()), "合并成功后应清理暂存会话");
    }

    @Test
    @DisplayName("分片上传：续传 init 返回已上传分片索引")
    void shouldResumeChunkUpload() throws IOException {
        ChunkUploadInitResult init = fileInfoService.initChunkUpload(initCommand("video.bin", 12L));
        fileInfoService.uploadChunkPart(init.uploadId(), 0,
                chunkPart("hello".getBytes(StandardCharsets.UTF_8)));

        ChunkUploadInitResult resumed = fileInfoService.initChunkUpload(
                initCommand("video.bin", 12L, init.uploadId(), null));

        assertEquals(init.uploadId(), resumed.uploadId());
        assertEquals(List.of(0), resumed.uploadedIndexes());
    }

    @Test
    @DisplayName("分片上传：缺片时 complete 抛参数错误并提示缺失索引，且保留临时目录")
    void shouldRejectIncompleteChunks() throws IOException {
        ChunkUploadInitResult init = fileInfoService.initChunkUpload(initCommand("video.bin", 12L));
        fileInfoService.uploadChunkPart(init.uploadId(), 0,
                chunkPart("hello".getBytes(StandardCharsets.UTF_8)));

        ChunkUploadCompleteCommand complete =
                completeCommand(init.uploadId(), "video.bin", 12L, UPLOADER_ID, null);
        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.completeChunkUpload(complete));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("缺少分片索引"));
        assertTrue(ex.getMessage().contains("1"));
        verify(fileStorage, never()).store(any(), any(), any());
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
        assertTrue(sessionExists(init.uploadId()), "失败时保留分片供续传");
    }

    @Test
    @DisplayName("分片上传：总大小超过 max-size-bytes 时 complete 抛参数错误")
    void shouldRejectOversizeChunkUpload() throws IOException {
        ChunkUploadInitResult init = fileInfoService.initChunkUpload(initCommand("video.bin", 12L));
        fileInfoService.uploadChunkPart(init.uploadId(), 0,
                chunkPart("hello".getBytes(StandardCharsets.UTF_8)));
        fileInfoService.uploadChunkPart(init.uploadId(), 1,
                chunkPart(" whale!".getBytes(StandardCharsets.UTF_8)));
        fileProperties.setMaxSizeBytes(5L);

        ChunkUploadCompleteCommand complete =
                completeCommand(init.uploadId(), "video.bin", 12L, UPLOADER_ID, null);
        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.completeChunkUpload(complete));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("超出上限"));
        verify(fileStorage, never()).store(any(), any(), any());
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
    }

    @Test
    @DisplayName("分片上传：分片总大小与声明大小不一致时抛参数错误")
    void shouldRejectChunkSizeMismatch() throws IOException {
        ChunkUploadInitResult init = fileInfoService.initChunkUpload(initCommand("video.bin", 20L));
        fileInfoService.uploadChunkPart(init.uploadId(), 0,
                chunkPart("hello".getBytes(StandardCharsets.UTF_8)));
        fileInfoService.uploadChunkPart(init.uploadId(), 1,
                chunkPart(" whale!".getBytes(StandardCharsets.UTF_8)));

        ChunkUploadCompleteCommand complete =
                completeCommand(init.uploadId(), "video.bin", 20L, UPLOADER_ID, null);
        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.completeChunkUpload(complete));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("分片总大小与声明大小不一致"));
    }

    @Test
    @DisplayName("分片上传：合并内容与扩展名不符时拒绝且保留分片供续传")
    void shouldRejectChunkContentMismatch() throws IOException {
        ChunkUploadInitResult init = fileInfoService.initChunkUpload(initCommand("report.pdf", 12L));
        byte[] fakeZip = "PK\u0003\u0004hello!".getBytes(StandardCharsets.ISO_8859_1);
        fileInfoService.uploadChunkPart(init.uploadId(), 0, chunkPart(fakeZip));
        fileInfoService.uploadChunkPart(init.uploadId(), 1,
                chunkPart("ab".getBytes(StandardCharsets.US_ASCII)));

        ChunkUploadCompleteCommand complete =
                completeCommand(init.uploadId(), "report.pdf", 12L, UPLOADER_ID, null);
        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.completeChunkUpload(complete));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("文件内容与扩展名不匹配"));
        verify(fileStorage, never()).store(any(), any(), any());
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
        assertTrue(sessionExists(init.uploadId()), "失败时保留分片供续传");
    }

    @Test
    @DisplayName("rapidUpload：命中已有对象时复用 bucket/objectKey 仅登记新元数据，不写存储")
    void shouldRapidUploadHitWithoutStoring() {
        when(fileAssetRepository.findReusableByDigest("D41D8CD98F00B204E9800998ECF8427E", 123L))
                .thenReturn(Optional.of(existingFile(123L)));

        FileRapidUploadResult result = fileInfoService.rapidUpload(
                rapidCommand("copy.pdf", "D41D8CD98F00B204E9800998ECF8427E", 123L, null));

        assertTrue(result.hit());
        assertNotNull(result.file());
        assertEquals("bluewhale", result.file().bucket());
        assertEquals("2026/10/19/stored.pdf", result.file().objectKey());
        assertEquals("copy.pdf", result.file().originalName());
        assertEquals("application/pdf", result.file().contentType());
        assertEquals(Long.valueOf(123L), result.file().fileSize());
        ArgumentCaptor<FileAssetAggregate> captor = ArgumentCaptor.forClass(FileAssetAggregate.class);
        verify(fileAssetRepository).saveWithQuotaCheck(captor.capture(), eq(userQuota(fileProperties.getQuotaBytes())));
        assertEquals("2026/10/19/stored.pdf", captor.getValue().getObjectKey());
        assertEquals("d41d8cd98f00b204e9800998ecf8427e", captor.getValue().getMd5());
        assertEquals(UPLOADER_ID, captor.getValue().getUploaderId());
        verify(fileStorage, never()).store(any(), any(), any());
    }

    @Test
    @DisplayName("rapidUpload：同用户同文件名命中时直接返回既有文件，不落库、不计配额")
    void shouldRapidUploadDedupeSameUserFile() {
        when(fileAssetRepository.findReusableByUploaderAndDigest(UPLOADER_ID,
                "D41D8CD98F00B204E9800998ECF8427E", 123L, "copy.pdf"))
                .thenReturn(Optional.of(existingFile(123L)));

        FileRapidUploadResult result = fileInfoService.rapidUpload(
                rapidCommand("copy.pdf", "D41D8CD98F00B204E9800998ECF8427E", 123L, null));

        assertTrue(result.hit());
        assertNotNull(result.file());
        assertEquals(Long.valueOf(11L), result.file().id());
        verify(fileAssetRepository, never()).findReusableByDigest(anyString(), anyLong());
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
        verify(fileAssetRepository, never()).sumNormalSizeByUploader(anyLong());
        verify(fileStorage, never()).store(any(), any(), any());
    }

    @Test
    @DisplayName("rapidUpload：未命中时返回 hit=false 且不落库、不占配额")
    void shouldRapidUploadMissWithoutPersisting() {
        when(fileAssetRepository.findReusableByDigest("d41d8cd98f00b204e9800998ecf8427e", 123L))
                .thenReturn(Optional.empty());

        FileRapidUploadResult result = fileInfoService.rapidUpload(
                rapidCommand("copy.pdf", "d41d8cd98f00b204e9800998ecf8427e", 123L, "application/pdf"));

        assertFalse(result.hit());
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
        verify(fileAssetRepository, never()).sumNormalSizeByUploader(anyLong());
        verify(fileStorage, never()).store(any(), any(), any());
    }

    @Test
    @DisplayName("rapidUpload：命中但配额不足时抛参数错误且不落库")
    void shouldRejectRapidUploadWhenQuotaExceeded() {
        fileProperties.setQuotaBytes(1000L);
        when(fileAssetRepository.findReusableByDigest("d41d8cd98f00b204e9800998ecf8427e", 500L))
                .thenReturn(Optional.of(existingFile(500L)));
        when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(800L);

        BizException ex = assertThrows(BizException.class, () -> fileInfoService.rapidUpload(
                rapidCommand("copy.pdf", "d41d8cd98f00b204e9800998ecf8427e", 500L, null)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("超出个人存储配额"));
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
    }

    @Test
    @DisplayName("upload：配额不足时抛参数错误且不写存储")
    void shouldRejectUploadWhenQuotaExceeded() throws IOException {
        fileProperties.setQuotaBytes(1000L);
        when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(990L);
        UploadContent file = uploadContent(new byte[20], "big.bin");

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("超出个人存储配额"));
        verify(fileStorage, never()).store(any(), any(), any());
    }

    @Test
    @DisplayName("upload：超出配置的租户配额时拒绝且不写存储")
    void shouldRejectUploadWhenTenantQuotaExceeded() throws IOException {
        fileProperties.getQuota().setTenantBytes(100L);
        when(fileAssetRepository.sumNormalSizeByTenant()).thenReturn(90L);
        UploadContent file = uploadContent(new byte[20], "tenant.bin");
        TenantContext.set(1L);
        try {
            BizException ex = assertThrows(BizException.class,
                    () -> fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID)));

            assertEquals(PARAM_ERROR_CODE, ex.getCode());
            assertTrue(ex.getMessage().contains("超出租户存储配额"));
        } finally {
            TenantContext.clear();
        }
        verify(fileStorage, never()).store(any(), any(), any());
    }

    @Test
    @DisplayName("upload：超出配置的桶配额时拒绝且不写存储")
    void shouldRejectUploadWhenBucketQuotaExceeded() throws IOException {
        fileProperties.getQuota().setBucketBytes(100L);
        when(fileAssetRepository.sumNormalSizeByBucket("archive")).thenReturn(95L);
        UploadContent file = uploadContent(new byte[10], "bucket.bin");
        TenantContext.set(1L);
        try {
            BizException ex = assertThrows(BizException.class,
                    () -> fileInfoService.upload(uploadCommand(file, "archive", UPLOADER_ID)));

            assertEquals(PARAM_ERROR_CODE, ex.getCode());
            assertTrue(ex.getMessage().contains("超出桶存储配额"));
        } finally {
            TenantContext.clear();
        }
        verify(fileStorage, never()).store(any(), any(), any());
    }

    @Test
    @DisplayName("upload：把个人/租户/桶三个维度组装为配额对象传给仓储")
    void shouldAssembleThreeDimensionQuota() throws IOException {
        fileProperties.getQuota().setTenantBytes(1000L);
        fileProperties.getQuota().setBucketBytes(2000L);
        UploadContent file = uploadContent("small".getBytes(StandardCharsets.UTF_8), "a.txt");
        TenantContext.set(1L);
        try {
            fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID));
        } finally {
            TenantContext.clear();
        }

        ArgumentCaptor<StorageQuota> captor = ArgumentCaptor.forClass(StorageQuota.class);
        verify(fileAssetRepository).saveWithQuotaCheck(any(FileAssetAggregate.class), captor.capture());
        StorageQuota quota = captor.getValue();
        assertEquals(fileProperties.getQuotaBytes(), quota.userBytes());
        assertEquals(1000L, quota.tenantBytes());
        assertEquals(2000L, quota.bucketBytes());
    }

    @Test
    @DisplayName("upload：配额为 0 表示不限，上传成功且不查询用量")
    void shouldUploadWhenQuotaUnlimited() throws IOException {
        fileProperties.setQuotaBytes(0L);
        UploadContent file = uploadContent("unlimited".getBytes(StandardCharsets.UTF_8), "a.txt");

        FileUploadResult result = fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID));

        assertEquals("a.txt", result.originalName());
        verify(fileAssetRepository, never()).sumNormalSizeByUploader(anyLong());
    }

    @Test
    @DisplayName("upload：按权限码策略放开的 2GB / 8GB 上限可上传超过全局默认上限的文件")
    void shouldUploadWithPolicyLimits() throws IOException {
        fileProperties.setMaxSizeBytes(10L);
        fileProperties.setQuotaBytes(10L);
        UploadContent file = uploadContent(new byte[100], "movie.mp4");

        FileUploadResult result = fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID,
                new UploadLimits(2147483648L, 8589934592L)));

        assertEquals(100L, result.fileSize());
        ArgumentCaptor<FileAssetAggregate> captor = ArgumentCaptor.forClass(FileAssetAggregate.class);
        verify(fileAssetRepository).saveWithQuotaCheck(captor.capture(), eq(userQuota(8589934592L)));
        assertEquals("movie.mp4", captor.getValue().getOriginalName());
    }

    @Test
    @DisplayName("quota：按生效策略返回 8GB 配额与剩余量")
    void shouldReturnPolicyQuota() {
        when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(123L);

        FileQuotaResult result = fileInfoService.quota(UPLOADER_ID, new UploadLimits(2147483648L, 8589934592L));

        assertEquals(8589934592L, result.quotaBytes());
        assertEquals(123L, result.usedBytes());
        assertEquals(8589934592L - 123L, result.remainingBytes());
        assertFalse(result.unlimited());
    }

    @Test
    @DisplayName("分片上传：持有视频策略可初始化 2GB 声明，未命中策略仍按默认 50MB 拒绝")
    void shouldApplyPolicyOnChunkInit() {
        ChunkUploadInitResult video = fileInfoService.initChunkUpload(
                initCommand("movie.mp4", 2147483648L, new UploadLimits(2147483648L, 8589934592L)));

        assertNotNull(video.uploadId());
        ChunkUploadMetadata recorded = chunkUploadStore.metadata(ChunkUploadSessionId.of(video.uploadId()));
        assertEquals(2147483648L, recorded.maxSizeBytes());
        assertEquals(8589934592L, recorded.quotaBytes());
        assertTrue(recorded.hasRecordedLimits());

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.initChunkUpload(initCommand("movie.mp4", 2147483648L)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("超出上限"));
    }

    @Test
    @DisplayName("分片上传：init 登记上限后，complete 即使持有更大权限也不能放大上限")
    void shouldNotWidenLimitsBetweenInitAndComplete() throws IOException {
        // init 在较小上限（100 字节）下登记会话，随后客户端上传 12 个分片
        ChunkUploadInitResult init = fileInfoService.initChunkUpload(
                initCommand("video.bin", 40L, new UploadLimits(100L, 1000L)));
        byte[] part = new byte[10];
        for (int i = 0; i < 12; i++) {
            fileInfoService.uploadChunkPart(init.uploadId(), i, chunkPart(part));
        }

        // complete 以更大权限声明 120 字节：仍按 init 登记的 100 字节上限拒绝
        ChunkUploadCompleteCommand complete = completeCommand(init.uploadId(), "video.bin", 120L,
                UPLOADER_ID, new UploadLimits(2147483648L, 8589934592L));
        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.completeChunkUpload(complete));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("超出上限"));
        verify(fileStorage, never()).store(any(), any(), any());
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
    }

    @Test
    @DisplayName("quota：返回已用量与剩余量")
    void shouldReturnQuotaUsage() {
        when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(123L);

        FileQuotaResult result = fileInfoService.quota(UPLOADER_ID, null);

        assertEquals(123L, result.usedBytes());
        assertEquals(fileProperties.getQuotaBytes(), result.quotaBytes());
        assertEquals(fileProperties.getQuotaBytes() - 123L, result.remainingBytes());
        assertFalse(result.unlimited());
    }

    @Test
    @DisplayName("quota：无用户态时返回不限配额且不查库")
    void shouldReturnUnlimitedQuotaWithoutUser() {
        FileQuotaResult result = fileInfoService.quota(null, null);

        assertTrue(result.unlimited());
        assertEquals(0L, result.usedBytes());
        assertEquals(0L, result.remainingBytes());
        verify(fileAssetRepository, never()).sumNormalSizeByUploader(anyLong());
    }

    @Test
    @DisplayName("quota：配额配置为 0 时返回不限且不查库")
    void shouldReturnUnlimitedQuotaWhenConfiguredUnlimited() {
        fileProperties.setQuotaBytes(0L);

        FileQuotaResult result = fileInfoService.quota(UPLOADER_ID, null);

        assertTrue(result.unlimited());
        assertEquals(0L, result.quotaBytes());
        verify(fileAssetRepository, never()).sumNormalSizeByUploader(anyLong());
    }

    @Test
    @DisplayName("quota：无记录时已用量返回 0")
    void shouldReturnZeroUsageWhenNoRecords() {
        when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(0L);

        FileQuotaResult result = fileInfoService.quota(UPLOADER_ID, null);

        assertEquals(0L, result.usedBytes());
        assertEquals(fileProperties.getQuotaBytes(), result.remainingBytes());
        assertFalse(result.unlimited());
    }

    @Test
    @DisplayName("quota：有租户上下文时同时返回租户与桶维度用量")
    void shouldReturnTenantAndBucketQuotaUsage() {
        TenantContext.set(1L);
        try {
            fileProperties.getQuota().setTenantBytes(1000L);
            fileProperties.getQuota().setBucketBytes(200L);
            when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(300L);
            when(fileAssetRepository.sumNormalSizeByTenant()).thenReturn(600L);
            when(fileAssetRepository.sumNormalSizeByBucket(fileProperties.getBucket().getDefault()))
                    .thenReturn(150L);

            FileQuotaResult result = fileInfoService.quota(UPLOADER_ID, null);

            assertEquals(300L, result.usedBytes());
            assertEquals(600L, result.tenantUsedBytes());
            assertEquals(1000L, result.tenantQuotaBytes());
            assertEquals(400L, result.tenantRemainingBytes());
            assertFalse(result.tenantUnlimited());
            assertEquals(fileProperties.getBucket().getDefault(), result.bucket());
            assertEquals(150L, result.bucketUsedBytes());
            assertEquals(50L, result.bucketRemainingBytes());
            assertFalse(result.bucketUnlimited());
        } finally {
            TenantContext.clear();
        }
    }

    @Test
    @DisplayName("quota：无租户上下文时租户与桶维度按不限返回且不查库")
    void shouldSkipTenantDimensionsWithoutTenantContext() {
        when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(10L);

        FileQuotaResult result = fileInfoService.quota(UPLOADER_ID, null);

        assertTrue(result.tenantUnlimited());
        assertEquals(0L, result.tenantUsedBytes());
        assertNull(result.bucket());
        assertTrue(result.bucketUnlimited());
        verify(fileAssetRepository, never()).sumNormalSizeByTenant();
        verify(fileAssetRepository, never()).sumNormalSizeByBucket(anyString());
    }

    @Test
    @DisplayName("quotaBuckets：按桶返回当前租户用量与剩余量")
    void shouldReturnQuotaUsageByBucket() {
        TenantContext.set(1L);
        try {
            fileProperties.getQuota().setBucketBytes(300L);
            when(fileLibraryStatQuery.bytesByBucket(1L)).thenReturn(List.of(
                    new FileLibraryStatQuery.BucketBytes("alpha", 100L),
                    new FileLibraryStatQuery.BucketBytes("beta", 300L)));

            List<FileBucketQuotaResult> result = fileInfoService.quotaBuckets();

            assertEquals(2, result.size());
            assertEquals("alpha", result.get(0).bucket());
            assertEquals(100L, result.get(0).usedBytes());
            assertEquals(200L, result.get(0).remainingBytes());
            assertFalse(result.get(0).unlimited());
            assertEquals(0L, result.get(1).remainingBytes());
        } finally {
            TenantContext.clear();
        }
    }

    @Test
    @DisplayName("quotaBuckets：无租户上下文返回空列表，避免跨租户聚合")
    void shouldReturnEmptyBucketQuotaWithoutTenant() {
        assertTrue(fileInfoService.quotaBuckets().isEmpty());
        verify(fileLibraryStatQuery, never()).bytesByBucket(anyLong());
    }

    @Test
    @DisplayName("upload：用量恰好达到配额上限时仍允许上传")
    void shouldAllowUploadAtQuotaBoundary() throws IOException {
        fileProperties.setQuotaBytes(1000L);
        when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(980L);
        UploadContent file = uploadContent(new byte[20], "edge.bin");

        FileUploadResult result = fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID));

        assertEquals(20L, result.fileSize());
        verify(fileStorage).store(eq("bluewhale"), anyString(), any(InputStream.class));
    }

    @Test
    @DisplayName("lock：正常文件写入归档锁定状态")
    void shouldLockFile() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.NORMAL)));

        fileInfoService.lock(7L);

        ArgumentCaptor<FileAssetAggregate> captor = ArgumentCaptor.forClass(FileAssetAggregate.class);
        verify(fileAssetRepository).save(captor.capture());
        assertEquals(7L, captor.getValue().getId());
        assertEquals(FileStatus.LOCKED, captor.getValue().getStatus());
    }

    @Test
    @DisplayName("lock：已锁定文件幂等，不重复保存")
    void shouldIgnoreRelock() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.LOCKED)));

        fileInfoService.lock(7L);

        verify(fileAssetRepository, never()).save(any(FileAssetAggregate.class));
    }

    @Test
    @DisplayName("lock：禁用文件不可锁定")
    void shouldRejectLockDisabledFile() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.DISABLED)));

        BizException ex = assertThrows(BizException.class, () -> fileInfoService.lock(7L));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("已禁用"));
        verify(fileAssetRepository, never()).save(any(FileAssetAggregate.class));
    }

    @Test
    @DisplayName("unlock：锁定文件恢复正常；未锁定文件不产生保存")
    void shouldUnlockOnlyLockedFile() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.LOCKED)));
        fileInfoService.unlock(7L);
        ArgumentCaptor<FileAssetAggregate> captor = ArgumentCaptor.forClass(FileAssetAggregate.class);
        verify(fileAssetRepository).save(captor.capture());
        assertEquals(FileStatus.NORMAL, captor.getValue().getStatus());

        when(fileAssetRepository.findById(8L)).thenReturn(Optional.of(fileWithStatus(8L, FileStatus.NORMAL)));
        fileInfoService.unlock(8L);
        verify(fileAssetRepository, times(1)).save(any(FileAssetAggregate.class));
    }

    @Test
    @DisplayName("recyclePage：管理视角不限上传者，普通用户仅查本人已删文件")
    void shouldPageRecycleByVisibility() {
        when(fileAssetRepository.pageRecycle(any(FileRecycleQuery.class)))
                .thenReturn(new FileRecyclePage(List.of(), 0L, 1L, 10L));

        fileInfoService.recyclePage(new FileRecyclePageQuery("报告", "bluewhale", UPLOADER_ID, true, 1L, 10L));
        fileInfoService.recyclePage(new FileRecyclePageQuery(null, null, UPLOADER_ID, false, 1L, 10L));

        ArgumentCaptor<FileRecycleQuery> captor = ArgumentCaptor.forClass(FileRecycleQuery.class);
        verify(fileAssetRepository, times(2)).pageRecycle(captor.capture());
        assertNull(captor.getAllValues().get(0).uploaderId());
        assertEquals(Long.valueOf(UPLOADER_ID), captor.getAllValues().get(1).uploaderId());
        assertEquals("报告", captor.getAllValues().get(0).originalName());
    }

    @Test
    @DisplayName("restore：已恢复文件幂等成功，不再触发配额校验")
    void shouldRestoreIdempotently() {
        FileAssetAggregate restored = FileAssetAggregate.reconstitute(7L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/24/a.txt", 12L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, false,
                LocalDateTime.now(), LocalDateTime.now(), "local");
        when(fileAssetRepository.findByIdIncludingDeleted(7L)).thenReturn(Optional.of(restored));
        TenantContext.set(1L);
        try {
            fileInfoService.restore(7L, UPLOADER_ID, false, new UploadLimits(100L, 5000L));
        } finally {
            TenantContext.clear();
        }

        verify(fileAssetRepository, never()).restoreWithQuotaCheck(anyLong(), any(StorageQuota.class));
    }

    @Test
    @DisplayName("restore：已删文件按生效配额恢复")
    void shouldRestoreDeletedFileWithQuota() {
        FileAssetAggregate deleted = FileAssetAggregate.reconstitute(7L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/24/a.txt", 12L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, true,
                LocalDateTime.now(), LocalDateTime.now(), "local");
        when(fileAssetRepository.findByIdIncludingDeleted(7L)).thenReturn(Optional.of(deleted));
        when(fileAssetRepository.restoreWithQuotaCheck(7L, userQuota(5000L))).thenReturn(true);
        TenantContext.set(1L);
        try {
            fileInfoService.restore(7L, UPLOADER_ID, false, new UploadLimits(100L, 5000L));
        } finally {
            TenantContext.clear();
        }

        verify(fileAssetRepository).restoreWithQuotaCheck(7L, userQuota(5000L));
    }

    @Test
    @DisplayName("restore：恢复时把租户与桶维度的配额一并传入仓储")
    void shouldPassTenantAndBucketQuotaOnRestore() {
        fileProperties.getQuota().setTenantBytes(1000L);
        fileProperties.getQuota().setBucketBytes(2000L);
        FileAssetAggregate deleted = FileAssetAggregate.reconstitute(7L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/24/a.txt", 12L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, true,
                LocalDateTime.now(), LocalDateTime.now(), "local");
        when(fileAssetRepository.findByIdIncludingDeleted(7L)).thenReturn(Optional.of(deleted));
        when(fileAssetRepository.restoreWithQuotaCheck(eq(7L), any(StorageQuota.class))).thenReturn(true);
        TenantContext.set(1L);
        try {
            fileInfoService.restore(7L, UPLOADER_ID, false, new UploadLimits(100L, 5000L));
        } finally {
            TenantContext.clear();
        }

        ArgumentCaptor<StorageQuota> captor = ArgumentCaptor.forClass(StorageQuota.class);
        verify(fileAssetRepository).restoreWithQuotaCheck(eq(7L), captor.capture());
        assertEquals(5000L, captor.getValue().userBytes());
        assertEquals(1000L, captor.getValue().tenantBytes());
        assertEquals(2000L, captor.getValue().bucketBytes());
    }

    @Test
    @DisplayName("delete：根文件级联删除版本，组内锁定版本导致整体拒绝")
    void shouldCascadeDeleteVersions() {
        FileAssetAggregate root = fileWithVersion(7L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(8L, 7L, 2, FileStatus.NORMAL);
        FileAssetAggregate lockedVersion = fileWithVersion(9L, 7L, 3, FileStatus.LOCKED);
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(7L)).thenReturn(List.of(lockedVersion, version2, root));

        BizException ex = assertThrows(BizException.class, () -> fileInfoService.delete(7L, UPLOADER_ID, false));
        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        verify(fileAssetRepository, never()).deleteById(anyLong());

        when(fileAssetRepository.findVersions(7L)).thenReturn(List.of(version2, root));
        TenantContext.set(1L);
        try {
            fileInfoService.delete(7L, UPLOADER_ID, false);
        } finally {
            TenantContext.clear();
        }

        verify(fileAssetRepository).deleteById(7L);
        assertEquals(2, publishedEvents.size());
        assertEquals(7L, ((FileAssetDomainEvent) publishedEvents.get(0)).fileId());
        assertEquals(8L, ((FileAssetDomainEvent) publishedEvents.get(1)).fileId());
    }

    @Test
    @DisplayName("delete：删除版本行只影响该版本，不查询版本组")
    void shouldDeleteSingleVersion() {
        FileAssetAggregate version = fileWithVersion(8L, 7L, 2, FileStatus.NORMAL);
        when(fileAssetRepository.findById(8L)).thenReturn(Optional.of(version));
        TenantContext.set(1L);
        try {
            fileInfoService.delete(8L, UPLOADER_ID, false);
        } finally {
            TenantContext.clear();
        }

        verify(fileAssetRepository, never()).findVersions(anyLong());
        verify(fileAssetRepository).deleteById(8L);
        assertEquals(1, publishedEvents.size());
        assertEquals(8L, ((FileAssetDomainEvent) publishedEvents.get(0)).fileId());
    }

    @Test
    @DisplayName("restore：根文件恢复同时恢复组内已删除版本并逐个发布事件")
    void shouldRestoreRootWithVersions() {
        FileAssetAggregate deletedRoot = FileAssetAggregate.reconstitute(7L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/25/a.txt", 12L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, true,
                LocalDateTime.now(), LocalDateTime.now(), "local", null, 1);
        FileAssetAggregate deletedVersion = FileAssetAggregate.reconstitute(8L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/25/b.txt", 13L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, true,
                LocalDateTime.now(), LocalDateTime.now(), "local", 7L, 2);
        when(fileAssetRepository.findByIdIncludingDeleted(7L)).thenReturn(Optional.of(deletedRoot));
        when(fileAssetRepository.findDeletedVersions(7L)).thenReturn(List.of(deletedVersion));
        when(fileAssetRepository.restoreWithQuotaCheck(eq(7L), any(StorageQuota.class))).thenReturn(true);
        TenantContext.set(1L);
        try {
            fileInfoService.restore(7L, UPLOADER_ID, false, new UploadLimits(100L, 5000L));
        } finally {
            TenantContext.clear();
        }

        verify(fileAssetRepository).restoreWithQuotaCheck(eq(7L), any(StorageQuota.class));
        assertEquals(2, publishedEvents.size());
        assertEquals(7L, ((FileAssetDomainEvent) publishedEvents.get(0)).fileId());
        assertEquals(8L, ((FileAssetDomainEvent) publishedEvents.get(1)).fileId());
        assertEquals(FileAssetDomainEvent.ChangeType.RESTORED,
                ((FileAssetDomainEvent) publishedEvents.get(1)).changeType());
    }

    @Test
    @DisplayName("restore：根文件正常时仅恢复传入的版本行")
    void shouldRestoreSingleVersionWhenRootAlive() {
        FileAssetAggregate root = fileWithVersion(7L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate deletedVersion = FileAssetAggregate.reconstitute(8L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/25/b.txt", 13L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, true,
                LocalDateTime.now(), LocalDateTime.now(), "local", 7L, 2);
        when(fileAssetRepository.findByIdIncludingDeleted(8L)).thenReturn(Optional.of(deletedVersion));
        when(fileAssetRepository.findByIdIncludingDeleted(7L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.restoreWithQuotaCheck(eq(8L), any(StorageQuota.class))).thenReturn(true);
        TenantContext.set(1L);
        try {
            fileInfoService.restore(8L, UPLOADER_ID, false, new UploadLimits(100L, 5000L));
        } finally {
            TenantContext.clear();
        }

        verify(fileAssetRepository).restoreWithQuotaCheck(eq(8L), any(StorageQuota.class));
        verify(fileAssetRepository, never()).findDeletedVersions(anyLong());
        assertEquals(1, publishedEvents.size());
        assertEquals(8L, ((FileAssetDomainEvent) publishedEvents.get(0)).fileId());
    }

    @Test
    @DisplayName("rename：仅更新原始文件名，不触碰存储定位")
    void shouldRenameOriginalName() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.NORMAL)));

        fileInfoService.rename(7L, "新名称.pdf", UPLOADER_ID, false);

        verify(fileAssetRepository).updateOriginalName(7L, "新名称.pdf");
    }

    @Test
    @DisplayName("rename：名称未变化时不产生更新")
    void shouldSkipRenameWhenUnchanged() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.NORMAL)));

        fileInfoService.rename(7L, "locked.pdf", UPLOADER_ID, false);

        verify(fileAssetRepository, never()).updateOriginalName(anyLong(), anyString());
    }

    @Test
    @DisplayName("move：先迁物理对象再更新桶名")
    void shouldMoveObjectThenUpdateBucket() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.NORMAL)));

        fileInfoService.move(7L, "archive", UPLOADER_ID, false);

        verify(fileStorage).move("bluewhale", "2026/10/24/locked.pdf", "archive", "local");
        verify(fileAssetRepository).updateBucket(7L, "archive");
    }

    @Test
    @DisplayName("move：元数据更新失败时回迁物理对象")
    void shouldCompensateWhenBucketUpdateFails() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.NORMAL)));
        doThrow(new BizException(ErrorCode.SYSTEM_ERROR)).when(fileAssetRepository).updateBucket(7L, "archive");

        assertThrows(BizException.class, () -> fileInfoService.move(7L, "archive", UPLOADER_ID, false));

        verify(fileStorage).move("bluewhale", "2026/10/24/locked.pdf", "archive", "local");
        verify(fileStorage).move("archive", "2026/10/24/locked.pdf", "bluewhale", "local");
    }

    @Test
    @DisplayName("move：归档锁定文件禁止移动，且不触达存储")
    void shouldRejectMovingLockedFile() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.LOCKED)));

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.move(7L, "archive", UPLOADER_ID, false));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        verify(fileStorage, never()).move(anyString(), anyString(), anyString(), any());
    }

    @Test
    @DisplayName("delete：归档锁定文件禁止删除")
    void shouldRejectDeletingLockedFile() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.LOCKED)));

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.delete(7L, UPLOADER_ID, false));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        assertTrue(ex.getMessage().contains("禁止删除"));
        verify(fileAssetRepository, never()).deleteById(anyLong());
    }

    @Test
    @DisplayName("changes：按更新时间游标分页并回传状态与更新时间")
    void shouldListChangesWithCursor() {
        FileAssetAggregate asset = FileAssetAggregate.reconstitute(7L, "locked.pdf", "locked.pdf", "bluewhale",
                "2026/10/24/locked.pdf", 12L, "application/pdf", null, FileStatus.LOCKED, null, false,
                LocalDateTime.of(2026, 10, 24, 9, 0), LocalDateTime.of(2026, 10, 24, 10, 0), null);
        when(fileAssetRepository.findChanges(any(), anyLong(), anyLong()))
                .thenReturn(new FileAssetPage(List.of(asset), 1L, 1L, 200L));

        PageResult<FileChangeResult> result = fileInfoService.changes(
                new FileChangesQuery(LocalDateTime.of(2026, 10, 24, 9, 0), 1L, 500L));

        assertEquals(1L, result.getTotal());
        assertEquals(Integer.valueOf(2), result.getRecords().get(0).status());
        assertEquals(LocalDateTime.of(2026, 10, 24, 10, 0), result.getRecords().get(0).updateTime());
        verify(fileAssetRepository).findChanges(any(), eq(1L), eq(200L));
    }

    @Test
    @DisplayName("getChangeDetail：已逻辑删除文件仍可查询并返回 deleted=1")
    void shouldReturnChangeDetailForDeletedFile() {
        FileAssetAggregate deleted = FileAssetAggregate.reconstitute(7L, "locked.pdf", "locked.pdf", "bluewhale",
                "2026/10/24/locked.pdf", 12L, "application/pdf", null, FileStatus.NORMAL, null, true,
                LocalDateTime.of(2026, 10, 24, 9, 0), LocalDateTime.of(2026, 10, 24, 10, 0), null);
        when(fileAssetRepository.findByIdIncludingDeleted(7L)).thenReturn(Optional.of(deleted));

        FileChangeResult result = fileInfoService.getChangeDetail(7L);

        assertEquals(Integer.valueOf(1), result.deleted());
        assertEquals(Integer.valueOf(1), result.status());
        assertEquals(LocalDateTime.of(2026, 10, 24, 10, 0), result.updateTime());
    }

    @Test
    @DisplayName("upload：仓储原子配额校验失败时补偿删除已写入对象，避免孤儿文件")
    void shouldCompensateStoredObjectWhenPersistRejected() throws IOException {
        fileProperties.setQuotaBytes(1000L);
        when(fileAssetRepository.saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class)))
                .thenThrow(new BizException(ErrorCode.PARAM_ERROR.getCode(), "超出个人存储配额"));
        UploadContent file = uploadContent("race-lost".getBytes(StandardCharsets.UTF_8), "race.txt");

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        ArgumentCaptor<String> objectKey = ArgumentCaptor.forClass(String.class);
        verify(fileStorage).store(eq("bluewhale"), objectKey.capture(), any(InputStream.class));
        verify(fileStorage).delete("bluewhale", objectKey.getValue());
    }

    @Test
    @DisplayName("upload：补偿删除失败不掩盖原始配额异常")
    void shouldKeepOriginalErrorWhenCompensationFails() throws IOException {
        fileProperties.setQuotaBytes(1000L);
        when(fileAssetRepository.saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class)))
                .thenThrow(new BizException(ErrorCode.PARAM_ERROR.getCode(), "超出个人存储配额"));
        doAnswer(invocation -> {
            throw new BizException(ErrorCode.SYSTEM_ERROR);
        }).when(fileStorage).delete(anyString(), anyString());
        UploadContent file = uploadContent("race-lost".getBytes(StandardCharsets.UTF_8), "race.txt");

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.upload(uploadCommand(file, null, UPLOADER_ID)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
    }

    @Test
    @DisplayName("分片上传：uploadId 非法或会话不存在时抛参数错误")
    void shouldRejectUnknownChunkSession() {
        BizException illegal = assertThrows(BizException.class,
                () -> fileInfoService.chunkUploadStatus("../../etc/passwd"));
        assertEquals(PARAM_ERROR_CODE, illegal.getCode());

        BizException missing = assertThrows(BizException.class,
                () -> fileInfoService.chunkUploadStatus(ChunkUploadSessionId.random().value()));
        assertEquals(PARAM_ERROR_CODE, missing.getCode());
        assertTrue(missing.getMessage().contains("上传会话不存在或已失效"));
    }

    @Test
    @DisplayName("batchDelete：重复 ID 去重后逐项成功并返回计数")
    void shouldBatchDeleteDistinctIds() {
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(fileWithStatus(1L, FileStatus.NORMAL)));
        when(fileAssetRepository.findById(2L)).thenReturn(Optional.of(fileWithStatus(2L, FileStatus.NORMAL)));

        FileBatchDeleteResult result = fileInfoService.batchDelete(
                new FileBatchDeleteCommand(List.of(1L, 2L, 1L), UPLOADER_ID, false));

        assertEquals(2, result.items().size());
        assertEquals(2, result.successCount());
        assertEquals(0, result.failureCount());
        verify(fileAssetRepository).deleteById(1L);
        verify(fileAssetRepository).deleteById(2L);
    }

    @Test
    @DisplayName("batchDelete：不存在与归档锁定逐项失败，不阻断其余项")
    void shouldReportPerItemBatchDeleteFailures() {
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(fileWithStatus(1L, FileStatus.NORMAL)));
        when(fileAssetRepository.findById(2L)).thenReturn(Optional.empty());
        when(fileAssetRepository.findById(3L)).thenReturn(Optional.of(fileWithStatus(3L, FileStatus.LOCKED)));

        FileBatchDeleteResult result = fileInfoService.batchDelete(
                new FileBatchDeleteCommand(List.of(1L, 2L, 3L), UPLOADER_ID, false));

        assertEquals(1, result.successCount());
        assertEquals(2, result.failureCount());
        assertFalse(result.items().get(1).success());
        assertFalse(result.items().get(2).success());
        assertTrue(result.items().get(2).message().contains("禁止删除"));
        verify(fileAssetRepository).deleteById(1L);
        verify(fileAssetRepository, never()).deleteById(2L);
        verify(fileAssetRepository, never()).deleteById(3L);
    }

    @Test
    @DisplayName("领域事件：批量删除只对成功条目发布 DELETED")
    void shouldPublishDeleteEventOnlyForSuccessfulItems() {
        FileAssetAggregate normal = FileAssetAggregate.reconstitute(1L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/24/a.txt", 12L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, false,
                LocalDateTime.now(), LocalDateTime.now(), "local");
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(normal));
        when(fileAssetRepository.findById(2L)).thenReturn(Optional.empty());
        TenantContext.set(1L);
        try {
            fileInfoService.batchDelete(new FileBatchDeleteCommand(List.of(1L, 2L), UPLOADER_ID, false));
        } finally {
            TenantContext.clear();
        }

        assertEquals(1, publishedEvents.size());
        FileAssetDomainEvent event = (FileAssetDomainEvent) publishedEvents.get(0);
        assertEquals(FileAssetDomainEvent.ChangeType.DELETED, event.changeType());
        assertEquals(1L, event.fileId());
        assertEquals(1L, event.tenantId());
        assertEquals("bluewhale", event.bucket());
        assertEquals(Long.valueOf(UPLOADER_ID), event.uploaderId());
        assertEquals(Long.valueOf(UPLOADER_ID), event.operatorId());
    }

    @Test
    @DisplayName("领域事件：锁定与解锁各自发布一次，重复调用不发布")
    void shouldPublishLockAndUnlockEvents() {
        when(fileAssetRepository.findById(7L)).thenReturn(Optional.of(fileWithStatus(7L, FileStatus.NORMAL)));
        fileInfoService.lock(7L);
        fileInfoService.lock(7L);

        when(fileAssetRepository.findById(8L)).thenReturn(Optional.of(fileWithStatus(8L, FileStatus.LOCKED)));
        fileInfoService.unlock(8L);

        assertEquals(2, publishedEvents.size());
        assertEquals(FileAssetDomainEvent.ChangeType.LOCKED,
                ((FileAssetDomainEvent) publishedEvents.get(0)).changeType());
        assertEquals(FileAssetDomainEvent.ChangeType.UNLOCKED,
                ((FileAssetDomainEvent) publishedEvents.get(1)).changeType());
        assertNull(((FileAssetDomainEvent) publishedEvents.get(0)).operatorId());
    }

    @Test
    @DisplayName("领域事件：恢复发布 RESTORED，已恢复的幂等调用不发布")
    void shouldPublishRestoredEventOnlyWhenActuallyRestored() {
        FileAssetAggregate deleted = FileAssetAggregate.reconstitute(7L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/24/a.txt", 12L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, true,
                LocalDateTime.now(), LocalDateTime.now(), "local");
        when(fileAssetRepository.findByIdIncludingDeleted(7L)).thenReturn(Optional.of(deleted));
        when(fileAssetRepository.restoreWithQuotaCheck(eq(7L), any(StorageQuota.class))).thenReturn(true);
        TenantContext.set(1L);
        try {
            fileInfoService.restore(7L, UPLOADER_ID, false, new UploadLimits(100L, 5000L));
        } finally {
            TenantContext.clear();
        }

        assertEquals(1, publishedEvents.size());
        FileAssetDomainEvent event = (FileAssetDomainEvent) publishedEvents.get(0);
        assertEquals(FileAssetDomainEvent.ChangeType.RESTORED, event.changeType());
        assertEquals(1L, event.tenantId());
        assertEquals(Long.valueOf(UPLOADER_ID), event.operatorId());

        publishedEvents.clear();
        FileAssetAggregate restored = FileAssetAggregate.reconstitute(7L, "a.txt", "a.txt", "bluewhale",
                "tenants/1/2026/10/24/a.txt", 12L, "text/plain", null, FileStatus.NORMAL, UPLOADER_ID, false,
                LocalDateTime.now(), LocalDateTime.now(), "local");
        when(fileAssetRepository.findByIdIncludingDeleted(7L)).thenReturn(Optional.of(restored));
        TenantContext.set(1L);
        try {
            fileInfoService.restore(7L, UPLOADER_ID, false, new UploadLimits(100L, 5000L));
        } finally {
            TenantContext.clear();
        }
        assertTrue(publishedEvents.isEmpty(), "幂等恢复不发布事件");
    }

    @Test
    @DisplayName("batchDelete：空列表与超过配置上限整体拒绝")
    void shouldRejectEmptyOrOversizedBatchDelete() {
        BizException empty = assertThrows(BizException.class,
                () -> fileInfoService.batchDelete(new FileBatchDeleteCommand(List.of(), UPLOADER_ID, false)));
        assertEquals(PARAM_ERROR_CODE, empty.getCode());

        fileProperties.getBatch().setMaxFiles(1);
        BizException oversized = assertThrows(BizException.class,
                () -> fileInfoService.batchDelete(
                        new FileBatchDeleteCommand(List.of(1L, 2L), UPLOADER_ID, false)));
        assertEquals(PARAM_ERROR_CODE, oversized.getCode());
        verify(fileAssetRepository, never()).deleteById(anyLong());
    }

    @Test
    @DisplayName("batchDelete：含空 ID 时整体拒绝")
    void shouldRejectNullIdInBatchDelete() {
        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.batchDelete(
                        new FileBatchDeleteCommand(Arrays.asList(1L, null), UPLOADER_ID, false)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        verify(fileAssetRepository, never()).deleteById(anyLong());
    }

    @Test
    @DisplayName("uploadVersion：写入根文件桶并登记组内最大版本号 + 1 的新版本")
    void shouldUploadNextVersion() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(root));

        FileVersionResult result = fileInfoService.uploadVersion(1L,
                uploadContent("v2-body".getBytes(StandardCharsets.UTF_8), "report-v2.pdf"), UPLOADER_ID, false,
                null);

        assertEquals(1L, result.parentId());
        assertEquals(2, result.version());
        assertTrue(result.latest());
        assertEquals("bluewhale", result.bucket());
        verify(fileStorage).store(eq("bluewhale"), eq(result.objectKey()), any(InputStream.class));
        ArgumentCaptor<FileAssetAggregate> captor = ArgumentCaptor.forClass(FileAssetAggregate.class);
        verify(fileAssetRepository).saveWithQuotaCheck(captor.capture(), any(StorageQuota.class));
        assertEquals(1L, captor.getValue().getParentId());
        assertEquals(2, captor.getValue().getVersion());
    }

    @Test
    @DisplayName("uploadVersion：传入版本行时回溯根文件并递增组内最大版本号")
    void shouldUploadVersionByVersionId() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        when(fileAssetRepository.findById(2L)).thenReturn(Optional.of(version2));
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(version2));

        FileVersionResult result = fileInfoService.uploadVersion(2L,
                uploadContent("v3-body".getBytes(StandardCharsets.UTF_8), "report-v3.pdf"), UPLOADER_ID, false,
                null);

        assertEquals(1L, result.parentId());
        assertEquals(3, result.version());
        verify(fileStorage).store(eq("bluewhale"), eq(result.objectKey()), any(InputStream.class));
    }

    @Test
    @DisplayName("uploadVersion：版本号并发冲突时重算版本号重试，不重复写存储")
    void shouldRetryUploadVersionOnVersionConflict() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findLatestVersion(1L))
                .thenReturn(Optional.of(root))
                .thenReturn(Optional.of(version2));
        when(fileAssetRepository.saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class)))
                .thenThrow(new DuplicateKeyException("uk_parent_version"))
                .thenAnswer(invocation -> invocation.getArgument(0));

        FileVersionResult result = fileInfoService.uploadVersion(1L,
                uploadContent("v2-body".getBytes(StandardCharsets.UTF_8), "report-v2.pdf"), UPLOADER_ID, false,
                null);

        assertEquals(3, result.version());
        verify(fileStorage, times(1)).store(eq("bluewhale"), eq(result.objectKey()), any(InputStream.class));
        verify(fileStorage, never()).delete(anyString(), anyString());
        verify(fileAssetRepository, times(2))
                .saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
    }

    @Test
    @DisplayName("uploadVersion：版本号冲突重试耗尽时补偿删除已写对象")
    void shouldCompensateWhenVersionConflictPersists() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class)))
                .thenThrow(new DuplicateKeyException("uk_parent_version"));

        assertThrows(DuplicateKeyException.class, () -> fileInfoService.uploadVersion(1L,
                uploadContent("v2-body".getBytes(StandardCharsets.UTF_8), "report-v2.pdf"), UPLOADER_ID, false,
                null));

        verify(fileAssetRepository, times(3))
                .saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class));
        verify(fileStorage).delete(eq("bluewhale"), anyString());
    }

    @Test
    @DisplayName("uploadVersion：归档锁定文件拒绝追加版本且不写存储")
    void shouldRejectVersionForLockedFile() {
        when(fileAssetRepository.findById(7L))
                .thenReturn(Optional.of(fileWithVersion(7L, null, 1, FileStatus.LOCKED)));

        BizException ex = assertThrows(BizException.class, () -> fileInfoService.uploadVersion(7L,
                uploadContent("v2-body".getBytes(StandardCharsets.UTF_8), "report-v2.pdf"), UPLOADER_ID, false,
                null));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        verify(fileStorage, never()).store(anyString(), anyString(), any(InputStream.class));
        verify(fileAssetRepository, never()).saveWithQuotaCheck(any(FileAssetAggregate.class),
                any(StorageQuota.class));
    }

    @Test
    @DisplayName("uploadVersion：个人配额不足时拒绝且不写存储")
    void shouldRejectVersionWhenQuotaExceeded() {
        when(fileAssetRepository.findById(1L))
                .thenReturn(Optional.of(fileWithVersion(1L, null, 1, FileStatus.NORMAL)));
        when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(100L);

        BizException ex = assertThrows(BizException.class, () -> fileInfoService.uploadVersion(1L,
                uploadContent("v2-body".getBytes(StandardCharsets.UTF_8), "report-v2.pdf"), UPLOADER_ID, false,
                new UploadLimits(1024L, 100L)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        verify(fileStorage, never()).store(anyString(), anyString(), any(InputStream.class));
    }

    @Test
    @DisplayName("versions：按根文件返回版本组，传入版本行时回溯根文件")
    void shouldListVersionsOfRoot() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        when(fileAssetRepository.findById(2L)).thenReturn(Optional.of(version2));
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(version2, root));

        List<FileVersionResult> versions = fileInfoService.versions(2L, UPLOADER_ID, false);

        assertEquals(2, versions.size());
        assertEquals(2, versions.get(0).version());
        assertEquals(1L, versions.get(0).parentId());
        assertTrue(versions.get(0).latest());
        assertEquals(1, versions.get(1).version());
        assertFalse(versions.get(1).latest());

        BizException notFound = assertThrows(BizException.class, () -> fileInfoService.versions(2L, 8L, false));
        assertEquals(NOT_FOUND_CODE, notFound.getCode());
    }

    @Test
    @DisplayName("rollback：复制目标版本内容到根文件桶并登记组内最大版本号 + 1")
    void shouldRollbackToTargetVersion() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate source = FileAssetAggregate.reconstitute(3L, "b.pdf", "报告-v2.pdf", "archive",
                "tenants/1/2026/10/20/b.pdf", 30L, "application/pdf", "AABB", FileStatus.NORMAL, 7L, false,
                LocalDateTime.of(2026, 10, 20, 9, 0), LocalDateTime.of(2026, 10, 20, 9, 0), "minio", 1L, 2);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(source, root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(source));
        when(fileStorage.load("archive", "tenants/1/2026/10/20/b.pdf", "minio"))
                .thenReturn(new ByteArrayInputStream("v2-body".getBytes(StandardCharsets.UTF_8)));

        FileVersionResult result = fileInfoService.rollback(1L, 2, UPLOADER_ID, false, null);

        assertEquals(1L, result.parentId());
        assertEquals(3, result.version());
        assertTrue(result.latest());
        assertEquals("报告-v2.pdf", result.originalName());
        assertEquals(Long.valueOf(30L), result.fileSize());
        assertEquals("aabb", result.md5());
        assertEquals("bluewhale", result.bucket());
        verify(fileStorage).store(eq("bluewhale"), eq(result.objectKey()), any(InputStream.class));
        ArgumentCaptor<FileAssetAggregate> captor = ArgumentCaptor.forClass(FileAssetAggregate.class);
        verify(fileAssetRepository).saveWithQuotaCheck(captor.capture(), any(StorageQuota.class));
        assertEquals(3, captor.getValue().getVersion());
        assertEquals(30L, captor.getValue().getFileSize());
        assertEquals("报告-v2.pdf", captor.getValue().getOriginalName());
    }

    @Test
    @DisplayName("rollback：目标版本不存在时返回 NOT_FOUND 且不触达存储")
    void shouldRejectRollbackToMissingVersion() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(root));

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.rollback(1L, 9, UPLOADER_ID, false, null));

        assertEquals(NOT_FOUND_CODE, ex.getCode());
        verify(fileStorage, never()).load(anyString(), anyString(), anyString());
        verify(fileStorage, never()).store(anyString(), anyString(), any(InputStream.class));
    }

    @Test
    @DisplayName("rollback：归档锁定文件拒绝回滚")
    void shouldRejectRollbackForLockedRoot() {
        when(fileAssetRepository.findById(7L))
                .thenReturn(Optional.of(fileWithVersion(7L, null, 1, FileStatus.LOCKED)));

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.rollback(7L, 1, UPLOADER_ID, false, null));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        verify(fileAssetRepository, never()).findVersions(anyLong());
        verify(fileStorage, never()).store(anyString(), anyString(), any(InputStream.class));
    }

    @Test
    @DisplayName("rollback：配额不足时拒绝且不读取或写入存储")
    void shouldRejectRollbackWhenQuotaExceeded() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate source = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(source, root));
        when(fileAssetRepository.sumNormalSizeByUploader(UPLOADER_ID)).thenReturn(100L);

        BizException ex = assertThrows(BizException.class, () -> fileInfoService.rollback(1L, 2, UPLOADER_ID, false,
                new UploadLimits(1024L, 100L)));

        assertEquals(PARAM_ERROR_CODE, ex.getCode());
        verify(fileStorage, never()).load(anyString(), anyString(), anyString());
        verify(fileStorage, never()).store(anyString(), anyString(), any(InputStream.class));
    }

    @Test
    @DisplayName("rollback：新版本落库失败时补偿删除已复制对象")
    void shouldCompensateWhenRollbackPersistFails() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate source = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(source, root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(source));
        when(fileStorage.load(anyString(), anyString(), any())).thenReturn(
                new ByteArrayInputStream("v2-body".getBytes(StandardCharsets.UTF_8)));
        when(fileAssetRepository.saveWithQuotaCheck(any(FileAssetAggregate.class), any(StorageQuota.class)))
                .thenThrow(new BizException(ErrorCode.SYSTEM_ERROR));

        assertThrows(BizException.class,
                () -> fileInfoService.rollback(1L, 2, UPLOADER_ID, false, null));

        verify(fileStorage).delete(eq("bluewhale"), anyString());
    }

    @Test
    @DisplayName("uploadVersion：超出保留上限时清理最旧版本并删除对象")
    void shouldPruneOldVersionsAfterUpload() throws Exception {
        fileProperties.getVersion().setMaxVersions(2);
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        FileAssetAggregate version3 = fileWithVersion(3L, 1L, 3, FileStatus.NORMAL);
        FileAssetAggregate version4 = fileWithVersion(4L, 1L, 4, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(version3));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(version4, version3, version2, root));
        when(fileAssetRepository.purgeVersionById(anyLong())).thenReturn(true);
        TenantContext.set(1L);
        try {
            fileInfoService.uploadVersion(1L, uploadContent("v4-body".getBytes(StandardCharsets.UTF_8), "a.txt"),
                    UPLOADER_ID, false, null);
        } finally {
            TenantContext.clear();
        }

        verify(fileAssetRepository).purgeVersionById(2L);
        verify(fileAssetRepository).purgeVersionById(3L);
        verify(fileStorage, times(2)).delete(anyString(), anyString(), anyString());
    }

    @Test
    @DisplayName("uploadVersion：max-versions <= 0 时不清理历史版本")
    void shouldNotPruneWhenUnlimited() throws Exception {
        fileProperties.getVersion().setMaxVersions(0);
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        FileAssetAggregate version3 = fileWithVersion(3L, 1L, 3, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(version3));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(version3, version2, root));
        TenantContext.set(1L);
        try {
            fileInfoService.uploadVersion(1L, uploadContent("v4-body".getBytes(StandardCharsets.UTF_8), "a.txt"),
                    UPLOADER_ID, false, null);
        } finally {
            TenantContext.clear();
        }

        verify(fileAssetRepository, never()).purgeVersionById(anyLong());
        verify(fileStorage, never()).delete(anyString(), anyString(), anyString());
    }

    @Test
    @DisplayName("uploadVersion：历史版本清理失败不影响本次上传结果")
    void shouldIgnorePruneFailure() throws Exception {
        fileProperties.getVersion().setMaxVersions(2);
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        FileAssetAggregate version3 = fileWithVersion(3L, 1L, 3, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(version3));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(version3, version2, root));
        doThrow(new BizException(ErrorCode.SYSTEM_ERROR)).when(fileStorage)
                .delete(anyString(), anyString(), anyString());
        TenantContext.set(1L);
        try {
            FileVersionResult result = fileInfoService.uploadVersion(1L,
                    uploadContent("v4-body".getBytes(StandardCharsets.UTF_8), "a.txt"), UPLOADER_ID, false, null);
            assertEquals("a.txt", result.originalName());
        } finally {
            TenantContext.clear();
        }

        verify(fileAssetRepository, never()).purgeVersionById(anyLong());
    }

    @Test
    @DisplayName("deleteVersion：删除历史版本并发布 DELETED 事件")
    void shouldDeleteHistoricalVersion() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        FileAssetAggregate version3 = fileWithVersion(3L, 1L, 3, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(version3, version2, root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(version3));
        when(fileAssetRepository.deleteVersionById(2L)).thenReturn(true);

        fileInfoService.deleteVersion(1L, 2, UPLOADER_ID, false);

        verify(fileAssetRepository).deleteVersionById(2L);
        assertEquals(1, publishedEvents.size());
    }

    @Test
    @DisplayName("deleteVersion：根版本与最新版本不可删除，不存在的版本返回未找到")
    void shouldRejectInvalidVersionDeletion() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        FileAssetAggregate version3 = fileWithVersion(3L, 1L, 3, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(version3, version2, root));
        when(fileAssetRepository.findLatestVersion(1L)).thenReturn(Optional.of(version3));

        BizException rootEx = assertThrows(BizException.class,
                () -> fileInfoService.deleteVersion(1L, 1, UPLOADER_ID, false));
        assertEquals(PARAM_ERROR_CODE, rootEx.getCode());

        BizException latestEx = assertThrows(BizException.class,
                () -> fileInfoService.deleteVersion(1L, 3, UPLOADER_ID, false));
        assertEquals(PARAM_ERROR_CODE, latestEx.getCode());

        BizException missingEx = assertThrows(BizException.class,
                () -> fileInfoService.deleteVersion(1L, 9, UPLOADER_ID, false));
        assertEquals(ErrorCode.NOT_FOUND.getCode(), missingEx.getCode());
        verify(fileAssetRepository, never()).deleteVersionById(anyLong());
    }

    @Test
    @DisplayName("deletedVersions：仅返回已删除的版本行，过滤根版本")
    void shouldListDeletedVersionsOnly() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = deletedVersion(2L, 1L, 2);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findDeletedVersions(1L)).thenReturn(List.of(version2, root));

        List<FileVersionResult> versions = fileInfoService.deletedVersions(1L, UPLOADER_ID, false);

        assertEquals(1, versions.size());
        assertEquals(2, versions.get(0).version());
        assertFalse(versions.get(0).latest());
    }

    @Test
    @DisplayName("restoreVersion：配额内恢复已删除版本并发布 RESTORED 事件")
    void shouldRestoreDeletedVersion() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = deletedVersion(2L, 1L, 2);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findDeletedVersions(1L)).thenReturn(List.of(version2));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(version2, root));
        when(fileAssetRepository.restoreWithQuotaCheck(eq(2L), any(StorageQuota.class))).thenReturn(true);

        FileVersionResult result = fileInfoService.restoreVersion(1L, 2, UPLOADER_ID, false, null);

        assertEquals(2, result.version());
        assertTrue(result.latest());
        verify(fileAssetRepository).restoreWithQuotaCheck(eq(2L), any(StorageQuota.class));
        assertEquals(1, publishedEvents.size());
    }

    @Test
    @DisplayName("restoreVersion：目标版本未删除或不存在时返回未找到")
    void shouldRejectRestoreMissingVersion() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findDeletedVersions(1L)).thenReturn(List.of());

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.restoreVersion(1L, 2, UPLOADER_ID, false, null));

        assertEquals(ErrorCode.NOT_FOUND.getCode(), ex.getCode());
        verify(fileAssetRepository, never()).restoreWithQuotaCheck(anyLong(), any(StorageQuota.class));
    }

    @Test
    @DisplayName("versionDetail/openVersionContent：按版本自身对象读取全量与区间内容")
    void shouldReadVersionContent() throws IOException {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(version2, root));
        when(fileStorage.load("bluewhale", "tenants/1/2026/10/25/a.txt", "local"))
                .thenReturn(new ByteArrayInputStream("v2".getBytes(StandardCharsets.UTF_8)));
        when(fileStorage.load("bluewhale", "tenants/1/2026/10/25/a.txt", 0L, 2L, "local"))
                .thenReturn(new ByteArrayInputStream("v2".getBytes(StandardCharsets.UTF_8)));

        FileInfoResult info = fileInfoService.versionDetail(1L, 2, UPLOADER_ID, false);
        assertEquals(Long.valueOf(2L), info.id());
        try (InputStream all = fileInfoService.openVersionContent(1L, 2, UPLOADER_ID, false)) {
            assertEquals("v2", new String(all.readAllBytes(), StandardCharsets.UTF_8));
        }
        try (InputStream range = fileInfoService.openVersionContent(1L, 2, UPLOADER_ID, false, 0L, 2L)) {
            assertEquals("v2", new String(range.readAllBytes(), StandardCharsets.UTF_8));
        }
    }

    @Test
    @DisplayName("versionDetail：版本不存在时返回未找到")
    void shouldRejectMissingVersionDetail() {
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(root));

        BizException ex = assertThrows(BizException.class,
                () -> fileInfoService.versionDetail(1L, 9, UPLOADER_ID, false));

        assertEquals(ErrorCode.NOT_FOUND.getCode(), ex.getCode());
    }

    @Test
    @DisplayName("pruneExcessVersions：按游标扫描超限文件并清理，不发布事件")
    void shouldPruneExcessVersionsAcrossFiles() {
        fileProperties.getVersion().setMaxVersions(2);
        fileProperties.getVersion().setCleanupBatchSize(2);
        FileAssetAggregate root = fileWithVersion(1L, null, 1, FileStatus.NORMAL);
        FileAssetAggregate version2 = fileWithVersion(2L, 1L, 2, FileStatus.NORMAL);
        FileAssetAggregate version3 = fileWithVersion(3L, 1L, 3, FileStatus.NORMAL);
        when(fileAssetRepository.findVersionRootIdsWithExcess(1, 0L, 2)).thenReturn(List.of(1L, 2L));
        when(fileAssetRepository.findVersionRootIdsWithExcess(1, 2L, 2)).thenReturn(List.of());
        when(fileAssetRepository.findById(1L)).thenReturn(Optional.of(root));
        when(fileAssetRepository.findById(2L)).thenReturn(Optional.empty());
        when(fileAssetRepository.findVersions(1L)).thenReturn(List.of(version3, version2, root));
        when(fileAssetRepository.purgeVersionById(2L)).thenReturn(true);

        int pruned = fileInfoService.pruneExcessVersions();

        assertEquals(1, pruned);
        verify(fileAssetRepository).purgeVersionById(2L);
        verify(fileAssetRepository, never()).purgeVersionById(3L);
        assertTrue(publishedEvents.isEmpty());
    }

    @Test
    @DisplayName("pruneExcessVersions：保留上限非正时直接返回 0")
    void shouldSkipPruneExcessWhenUnlimited() {
        fileProperties.getVersion().setMaxVersions(0);

        assertEquals(0, fileInfoService.pruneExcessVersions());
        verify(fileAssetRepository, never()).findVersionRootIdsWithExcess(anyInt(), anyLong(), anyLong());
    }

    /**
     * 判断分片暂存会话是否仍存在
     *
     * @param uploadId 上传会话 ID
     * @return 会话存在时返回 {@code true}
     */
    private boolean sessionExists(String uploadId) {
        return chunkUploadStore.exists(ChunkUploadSessionId.of(uploadId));
    }

    /**
     * 应用层测试替身：内存分片暂存，避免单测依赖基础设施实现（保持分层依赖方向）。
     */
    private static final class InMemoryChunkUploadStore implements ChunkUploadStore {

        /** 会话 ID → 暂存内容 */
        private final Map<String, Session> sessions = new HashMap<>();

        @Override
        public void initialize(ChunkUploadSessionId sessionId, ChunkUploadMetadata metadata) {
            Session session = sessions.computeIfAbsent(sessionId.value(), key -> new Session());
            session.contentType = metadata.contentType();
            session.metadata = metadata;
        }

        @Override
        public boolean exists(ChunkUploadSessionId sessionId) {
            return sessions.containsKey(sessionId.value());
        }

        @Override
        public ChunkUploadMetadata metadata(ChunkUploadSessionId sessionId) {
            Session session = sessions.get(sessionId.value());
            return session == null ? null : session.metadata;
        }

        @Override
        public void storePart(ChunkUploadSessionId sessionId, int index, InputStream content, long size) {
            Session session = require(sessionId);
            try {
                session.parts.put(index, content.readAllBytes());
            } catch (IOException e) {
                throw new BizException(ErrorCode.SYSTEM_ERROR);
            }
        }

        @Override
        public List<Integer> uploadedPartIndexes(ChunkUploadSessionId sessionId) {
            Session session = sessions.get(sessionId.value());
            if (session == null) {
                return List.of();
            }
            return List.copyOf(session.parts.keySet());
        }

        @Override
        public MergedChunkUpload merge(ChunkUploadSessionId sessionId, int partCount) {
            Session session = require(sessionId);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            for (int i = 0; i < partCount; i++) {
                byte[] part = session.parts.get(i);
                if (part == null) {
                    throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "缺少分片索引: " + i);
                }
                out.writeBytes(part);
            }
            byte[] merged = out.toByteArray();
            return new MergedChunkUpload(new ByteArrayInputStream(merged), merged.length,
                    session.contentType, DigestUtils.md5DigestAsHex(merged));
        }

        @Override
        public void discard(ChunkUploadSessionId sessionId) {
            sessions.remove(sessionId.value());
        }

        /**
         * 获取会话暂存内容，不存在时抛出参数错误
         *
         * @param sessionId 会话标识
         * @return 会话暂存内容
         */
        private Session require(ChunkUploadSessionId sessionId) {
            Session session = sessions.get(sessionId.value());
            if (session == null) {
                throw new BizException(ErrorCode.PARAM_ERROR.getCode(), "上传会话不存在或已失效");
            }
            return session;
        }
    }

    /**
     * 单个上传会话的暂存内容。
     */
    private static final class Session {

        /** 分片索引 → 分片内容（按索引升序） */
        private final Map<Integer, byte[]> parts = new TreeMap<>();

        /** 会话登记的 MIME 类型 */
        private String contentType;

        /** 会话登记的元数据（含初始化时生效的上传上限） */
        private ChunkUploadMetadata metadata;
    }
}
