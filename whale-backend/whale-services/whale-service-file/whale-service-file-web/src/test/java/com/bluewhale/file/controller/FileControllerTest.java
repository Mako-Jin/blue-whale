package com.bluewhale.file.controller;

import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.core.handler.GlobalExceptionHandler;
import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.file.assemble.FileAssembler;
import com.bluewhale.file.config.FileProperties;
import com.bluewhale.file.model.UploadLimits;
import com.bluewhale.file.model.command.RapidUploadCommand;
import com.bluewhale.file.model.command.UploadFileCommand;
import com.bluewhale.file.model.query.FilePageQuery;
import com.bluewhale.file.model.query.FileRecyclePageQuery;
import com.bluewhale.file.model.result.FileBucketQuotaResult;
import com.bluewhale.file.model.result.FileInfoResult;
import com.bluewhale.file.model.result.FileQuotaResult;
import com.bluewhale.file.model.result.FileQuotaSettingsResult;
import com.bluewhale.file.model.result.FileRapidUploadResult;
import com.bluewhale.file.model.result.FileRecycleResult;
import com.bluewhale.file.model.result.FileUploadResult;
import com.bluewhale.file.service.FileInfoService;
import com.bluewhale.file.service.TenantQuotaService;
import com.bluewhale.file.service.support.FileUploadPolicy;
import com.bluewhale.file.service.support.UploadPolicyRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;
import org.springframework.web.accept.ApiVersionStrategy;
import org.springframework.web.accept.DefaultApiVersionStrategy;
import org.springframework.web.accept.PathApiVersionResolver;
import org.springframework.web.accept.SemanticApiVersionParser;

import java.io.ByteArrayInputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * {@link FileController} 控制器层单元测试（standalone MockMvc）。
 *
 * <p>覆盖在线预览的 {@code Content-Disposition} 分流（含 SVG 与 text/html 拒绝内联）、
 * 普通上传全量读入预检、秒传接口响应、配额查询响应、分页查询的 Request→Query 转换，
 * 以及 G1 上传策略的默认上限口径。</p>
 *
 * @author BlueWhale
 */
class FileControllerTest {

    private static final long FILE_ID = 7L;
    private static final long UPLOADER_ID = 9L;
    private static final String MD5 = "d41d8cd98f00b204e9800998ecf8427e";

    private final FileInfoService fileInfoService = mock(FileInfoService.class);

    private final TenantQuotaService tenantQuotaService = mock(TenantQuotaService.class);

    private final FileProperties fileProperties = new FileProperties();

    private final FileUploadPolicy fileUploadPolicy =
            new FileUploadPolicy(fileProperties, new UploadPolicyRegistry(fileProperties));

    private final FileAssembler fileAssembler = Mappers.getMapper(FileAssembler.class);

    private final FileController controller =
            new FileController(fileInfoService, fileUploadPolicy, fileAssembler, tenantQuotaService);

    private MockMvc mockMvc;

    /**
     * 构建 standalone MockMvc：仅注册控制器、校验器与全局异常处理器，不装配权限拦截器
     */
    @BeforeEach
    void setUp() {
        LocalValidatorFactoryBean validator = new LocalValidatorFactoryBean();
        validator.afterPropertiesSet();
        ApiVersionStrategy versionStrategy = new DefaultApiVersionStrategy(
                List.of(new PathApiVersionResolver(1, requestPath -> true)),
                new SemanticApiVersionParser(), false, null, true, null, null);
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setValidator(validator)
                .setControllerAdvice(new GlobalExceptionHandler())
                .setApiVersionStrategy(versionStrategy)
                .build();
    }

    /**
     * 构造文件详情结果
     *
     * @param contentType MIME 类型
     * @return 文件详情结果
     */
    private static FileInfoResult fileInfo(String contentType) {
        return new FileInfoResult(FILE_ID, "stored.pdf", "sample.pdf", "bluewhale",
                "2026/10/19/stored.pdf", 5L, contentType, null, UPLOADER_ID, null);
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：PDF 以 inline 呈现并带 nosniff")
    void previewPdfShouldBeInline() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("application/pdf"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("inline")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, containsString("application/pdf")));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：非安全类型回落 attachment")
    void previewUnsafeTypeShouldFallbackToAttachment() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("application/zip"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("attachment")))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    @Test
    @DisplayName("POST /file/v1/upload/rapid：合法请求返回 hit 与文件元数据")
    void rapidUploadShouldReturnHitResult() throws Exception {
        FileUploadResult file = new FileUploadResult(21L, "stored.pdf", "copy.pdf", "bluewhale",
                "2026/10/19/stored.pdf", 123L, "application/pdf", MD5);
        when(fileInfoService.rapidUpload(any(RapidUploadCommand.class)))
                .thenReturn(new FileRapidUploadResult(true, file));

        mockMvc.perform(post("/file/v1/upload/rapid")
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fileName\":\"copy.pdf\",\"md5\":\"" + MD5 + "\",\"size\":123,"
                                + "\"contentType\":\"application/pdf\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.data.hit").value(true))
                .andExpect(jsonPath("$.data.file.originalName").value("copy.pdf"))
                .andExpect(jsonPath("$.data.file.objectKey").value("2026/10/19/stored.pdf"));

        ArgumentCaptor<RapidUploadCommand> captor = ArgumentCaptor.forClass(RapidUploadCommand.class);
        verify(fileInfoService).rapidUpload(captor.capture());
        assertEquals(UPLOADER_ID, captor.getValue().uploaderId());
        assertEquals(MD5, captor.getValue().md5());
    }

    @Test
    @DisplayName("GET /file/v1/quota：返回已用、配额与剩余字节数")
    void quotaShouldReturnUsage() throws Exception {
        when(fileInfoService.quota(eq(UPLOADER_ID), any(UploadLimits.class)))
                .thenReturn(new FileQuotaResult(123L, 1000L, 877L, false));

        mockMvc.perform(get("/file/v1/quota").header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.data.usedBytes").value(123L))
                .andExpect(jsonPath("$.data.quotaBytes").value(1000L))
                .andExpect(jsonPath("$.data.remainingBytes").value(877L))
                .andExpect(jsonPath("$.data.unlimited").value(false));

        verify(fileInfoService).quota(eq(UPLOADER_ID), any(UploadLimits.class));
    }

    @Test
    @DisplayName("GET /file/v1/quota：响应包含租户与桶维度字段")
    void quotaShouldReturnTenantAndBucketDimensions() throws Exception {
        when(fileInfoService.quota(eq(UPLOADER_ID), any(UploadLimits.class)))
                .thenReturn(new FileQuotaResult(10L, 100L, 90L, false,
                        50L, 500L, 450L, false, "docs", 20L, 200L, 180L, false));

        mockMvc.perform(get("/file/v1/quota").header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tenantUsedBytes").value(50L))
                .andExpect(jsonPath("$.data.tenantQuotaBytes").value(500L))
                .andExpect(jsonPath("$.data.tenantRemainingBytes").value(450L))
                .andExpect(jsonPath("$.data.tenantUnlimited").value(false))
                .andExpect(jsonPath("$.data.bucket").value("docs"))
                .andExpect(jsonPath("$.data.bucketUsedBytes").value(20L))
                .andExpect(jsonPath("$.data.bucketRemainingBytes").value(180L));
    }

    @Test
    @DisplayName("GET /file/v1/quota/buckets：返回按桶用量列表")
    void quotaBucketsShouldReturnList() throws Exception {
        when(fileInfoService.quotaBuckets()).thenReturn(List.of(
                new FileBucketQuotaResult("docs", 100L, 500L, 400L, false),
                new FileBucketQuotaResult("media", 0L, 0L, 0L, true)));

        mockMvc.perform(get("/file/v1/quota/buckets")
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.data.length()").value(2))
                .andExpect(jsonPath("$.data[0].bucket").value("docs"))
                .andExpect(jsonPath("$.data[0].usedBytes").value(100L))
                .andExpect(jsonPath("$.data[0].unlimited").value(false))
                .andExpect(jsonPath("$.data[1].bucket").value("media"))
                .andExpect(jsonPath("$.data[1].unlimited").value(true));

        verify(fileInfoService).quotaBuckets();
    }

    @Test
    @DisplayName("GET /file/v1/quota/settings：返回生效设置与来源")
    void quotaSettingsShouldReturnSource() throws Exception {
        when(tenantQuotaService.currentSettings())
                .thenReturn(new FileQuotaSettingsResult(1L, 1000L, 200L,
                        FileQuotaSettingsResult.SOURCE_OVERRIDE));

        mockMvc.perform(get("/file/v1/quota/settings")
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.tenantId").value(1L))
                .andExpect(jsonPath("$.data.tenantBytes").value(1000L))
                .andExpect(jsonPath("$.data.bucketBytes").value(200L))
                .andExpect(jsonPath("$.data.source").value("OVERRIDE"));
    }

    @Test
    @DisplayName("PUT /file/v1/quota/settings：保存当前租户配额")
    void saveQuotaSettingsShouldDelegate() throws Exception {
        when(tenantQuotaService.save(1000L, 200L))
                .thenReturn(new FileQuotaSettingsResult(1L, 1000L, 200L,
                        FileQuotaSettingsResult.SOURCE_OVERRIDE));

        mockMvc.perform(put("/file/v1/quota/settings")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tenantBytes\":1000,\"bucketBytes\":200}")
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.source").value("OVERRIDE"));

        verify(tenantQuotaService).save(1000L, 200L);
    }

    @Test
    @DisplayName("GET /file/v1/page：Request 转换为 Query 并返回映射后的分页响应")
    void pageShouldConvertRequestToQuery() throws Exception {
        when(fileInfoService.page(any(FilePageQuery.class)))
                .thenReturn(com.bluewhale.common.core.result.PageResult.of(List.of(fileInfo("application/pdf")),
                        1L, 1L, 10L));

        mockMvc.perform(get("/file/v1/page")
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .param("current", "1")
                        .param("size", "10")
                        .param("originalName", "sample"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.records[0].originalName").value("sample.pdf"));

        ArgumentCaptor<FilePageQuery> captor = ArgumentCaptor.forClass(FilePageQuery.class);
        verify(fileInfoService).page(captor.capture());
        assertEquals(1L, captor.getValue().current());
        assertEquals(10L, captor.getValue().size());
        assertEquals("sample", captor.getValue().originalName());
        assertEquals(UPLOADER_ID, captor.getValue().requesterId());
        assertEquals(false, captor.getValue().canManage());
    }

    @Test
    @DisplayName("GET /file/v1/page：onlyMine 与 sys:file:manage 一并透传到查询（管理员「我的文件」视图）")
    void pageShouldPassOnlyMineAndManagePermission() throws Exception {
        when(fileInfoService.page(any(FilePageQuery.class)))
                .thenReturn(com.bluewhale.common.core.result.PageResult.of(List.of(fileInfo("application/pdf")),
                        1L, 1L, 10L));

        mockMvc.perform(get("/file/v1/page")
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(WebHeaders.PERMISSION_CODES, "sys:file:manage")
                        .param("onlyMine", "true"))
                .andExpect(status().isOk());

        ArgumentCaptor<FilePageQuery> captor = ArgumentCaptor.forClass(FilePageQuery.class);
        verify(fileInfoService).page(captor.capture());
        assertEquals(true, captor.getValue().canManage());
        assertEquals(true, captor.getValue().onlyMine());
    }

    @Test
    @DisplayName("GET /file/v1/recycle/page：Request 转 Query 并返回回收站分页")
    void recyclePageShouldConvertRequest() throws Exception {
        when(fileInfoService.recyclePage(any(FileRecyclePageQuery.class)))
                .thenReturn(com.bluewhale.common.core.result.PageResult.of(List.of(
                        new FileRecycleResult(FILE_ID, "stored.pdf", "sample.pdf", "bluewhale", 5L,
                                "application/pdf", 1, UPLOADER_ID,
                                LocalDateTime.of(2026, 10, 19, 10, 0), LocalDateTime.of(2026, 10, 19, 11, 0),
                                LocalDateTime.of(2026, 10, 19, 11, 0))),
                        1L, 1L, 10L));

        mockMvc.perform(get("/file/v1/recycle/page")
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .param("current", "1")
                        .param("size", "10")
                        .param("originalName", "sample")
                        .param("bucket", "bluewhale"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1))
                .andExpect(jsonPath("$.data.records[0].originalName").value("sample.pdf"))
                .andExpect(jsonPath("$.data.records[0].updateTime").exists());

        ArgumentCaptor<FileRecyclePageQuery> captor = ArgumentCaptor.forClass(FileRecyclePageQuery.class);
        verify(fileInfoService).recyclePage(captor.capture());
        assertEquals("sample", captor.getValue().originalName());
        assertEquals("bluewhale", captor.getValue().bucket());
        assertEquals(UPLOADER_ID, captor.getValue().requesterId());
        assertEquals(false, captor.getValue().canManage());
    }

    @Test
    @DisplayName("POST /file/v1/{id}/restore：透传调用者、管理权限与生效配额")
    void restoreShouldDelegate() throws Exception {
        mockMvc.perform(post("/file/v1/{id}/restore", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(WebHeaders.PERMISSION_CODES, "sys:file:manage"))
                .andExpect(status().isOk());

        ArgumentCaptor<UploadLimits> captor = ArgumentCaptor.forClass(UploadLimits.class);
        verify(fileInfoService).restore(eq(FILE_ID), eq(UPLOADER_ID), eq(true), captor.capture());
        assertEquals(fileProperties.getQuotaBytes(), captor.getValue().quotaBytes());
    }

    @Test
    @DisplayName("GET /file/v1/batch/download：返回 ZIP 头并透传文件ID列表")
    void batchDownloadShouldDelegate() throws Exception {
        doAnswer(invocation -> {
            ((OutputStream) invocation.getArgument(3)).write(new byte[]{0x50, 0x4B});
            return null;
        }).when(fileInfoService).downloadBatch(anyList(), eq(UPLOADER_ID), eq(false), any(OutputStream.class));

        mockMvc.perform(get("/file/v1/batch/download")
                        .param("ids", "1", "2")
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"files.zip\""));

        verify(fileInfoService).downloadBatch(eq(List.of(1L, 2L)), eq(UPLOADER_ID), eq(false),
                any(OutputStream.class));
    }

    @Test
    @DisplayName("PUT /file/v1/{id}/rename：透传新名称与调用者身份")
    void renameShouldDelegate() throws Exception {
        mockMvc.perform(put("/file/v1/{id}/rename", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"originalName\":\"新名称.pdf\"}"))
                .andExpect(status().isOk());

        verify(fileInfoService).rename(FILE_ID, "新名称.pdf", UPLOADER_ID, false);
    }

    @Test
    @DisplayName("PUT /file/v1/{id}/move：透传目标桶，管理权限生效")
    void moveShouldDelegate() throws Exception {
        mockMvc.perform(put("/file/v1/{id}/move", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(WebHeaders.PERMISSION_CODES, "sys:file:manage")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bucket\":\"archive\"}"))
                .andExpect(status().isOk());

        verify(fileInfoService).move(FILE_ID, "archive", UPLOADER_ID, true);
    }

    @Test
    @DisplayName("GET /file/v1/{id}/presigned：透传过期秒数并返回预签名地址")
    void presignedShouldReturnUrlAndExpiry() throws Exception {
        when(fileInfoService.presignedUrl(FILE_ID, 600, UPLOADER_ID, false))
                .thenReturn(new com.bluewhale.file.model.result.FilePresignedResult("https://s3.example/x", 600));

        mockMvc.perform(get("/file/v1/{id}/presigned", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .param("expiresSeconds", "600"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.url").value("https://s3.example/x"))
                .andExpect(jsonPath("$.data.expiresSeconds").value(600));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：MIME 类型大小写不敏感，text/plain 仍 inline")
    void previewShouldMatchContentTypeCaseInsensitively() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("TEXT/PLAIN"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("inline")));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：MIME 类型缺失时回落 attachment 与 octet-stream")
    void previewShouldFallbackWhenContentTypeMissing() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo(""));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("attachment")))
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, containsString("application/octet-stream")));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：原始文件名为空时使用占位名")
    void previewShouldUseFallbackFilename() throws Exception {
        FileInfoResult info = new FileInfoResult(FILE_ID, "stored.pdf", null, "bluewhale",
                "2026/10/19/stored.pdf", 5L, "application/pdf", null, UPLOADER_ID, null);
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(info);
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("download")));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/download：无 Range 返回 200 全量并声明 Accept-Ranges 与 ETag")
    void downloadWithoutRangeShouldReturnFullContent() throws Exception {
        FileInfoResult info = new FileInfoResult(FILE_ID, "sample.mp3", "sample.mp3", "bluewhale",
                "2026/10/19/sample.mp3", 5L, "audio/mpeg", MD5, UPLOADER_ID, null);
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(info);
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/download", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCEPT_RANGES, "bytes"))
                .andExpect(header().string(HttpHeaders.ETAG, "\"" + MD5 + "\""))
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, 5L))
                .andExpect(header().doesNotExist(HttpHeaders.CONTENT_RANGE));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：Range 命中返回 206 与 Content-Range")
    void previewWithRangeShouldReturnPartialContent() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("audio/mpeg"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false, 1L, 2L))
                .thenReturn(new ByteArrayInputStream("el".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(HttpHeaders.RANGE, "bytes=1-2"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.ACCEPT_RANGES, "bytes"))
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE, "bytes 1-2/5"))
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, 2L));

        verify(fileInfoService).openContent(FILE_ID, UPLOADER_ID, false, 1L, 2L);
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：后缀 Range 取末尾字节")
    void previewWithSuffixRangeShouldReturnTail() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("audio/mpeg"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false, 3L, 2L))
                .thenReturn(new ByteArrayInputStream("lo".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(HttpHeaders.RANGE, "bytes=-2"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE, "bytes 3-4/5"));

        verify(fileInfoService).openContent(FILE_ID, UPLOADER_ID, false, 3L, 2L);
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：Range 越界返回 416 且不读取内容")
    void previewWithOutOfRangeShouldReturn416() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("audio/mpeg"));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(HttpHeaders.RANGE, "bytes=5-9"))
                .andExpect(status().isRequestedRangeNotSatisfiable())
                .andExpect(header().string(HttpHeaders.ACCEPT_RANGES, "bytes"))
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE, "bytes */5"));

        verify(fileInfoService, never()).openContent(FILE_ID, UPLOADER_ID, false);
        verify(fileInfoService, never()).openContent(anyLong(), anyLong(), anyBoolean(), anyLong(), anyLong());
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：多段 Range 返回 206 multipart/byteranges")
    void previewWithMultipleRangesShouldReturnMultipart() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("audio/mpeg"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false, 0L, 2L))
                .thenReturn(new ByteArrayInputStream("he".getBytes(StandardCharsets.UTF_8)));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false, 3L, 2L))
                .thenReturn(new ByteArrayInputStream("lo".getBytes(StandardCharsets.UTF_8)));

        MvcResult result = mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(HttpHeaders.RANGE, "bytes=0-1,3-4"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, containsString("multipart/byteranges")))
                .andReturn();

        String contentType = result.getResponse().getContentType();
        String boundary = contentType.substring(contentType.indexOf("boundary=") + "boundary=".length());
        String body = result.getResponse().getContentAsString();
        assertTrue(body.contains("--" + boundary), body);
        assertTrue(body.contains("Content-Range: bytes 0-1/5"), body);
        assertTrue(body.contains("Content-Range: bytes 3-4/5"), body);
        assertTrue(body.contains("he"), body);
        assertTrue(body.contains("lo"), body);
        assertTrue(body.endsWith("--" + boundary + "--\r\n"), body);
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：多段 Range 部分越界时只返回可满足段")
    void previewWithPartiallyUnsatisfiableRangesShouldKeepSatisfiable() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("audio/mpeg"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false, 0L, 2L))
                .thenReturn(new ByteArrayInputStream("he".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(HttpHeaders.RANGE, "bytes=0-1,9-10"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE, "bytes 0-1/5"))
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, 2L));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：多段 Range 全部越界返回 416")
    void previewWithAllUnsatisfiableRangesShouldReturn416() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("audio/mpeg"));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(HttpHeaders.RANGE, "bytes=9-10,20-30"))
                .andExpect(status().isRequestedRangeNotSatisfiable())
                .andExpect(header().string(HttpHeaders.CONTENT_RANGE, "bytes */5"));

        verify(fileInfoService, never()).openContent(anyLong(), anyLong(), anyBoolean(), anyLong(), anyLong());
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：超过 8 段 Range 回落 200 全量")
    void previewWithTooManyRangesShouldReturnFullContent() throws Exception {
        FileInfoResult info = new FileInfoResult(FILE_ID, "sample.mp3", "sample.mp3", "bluewhale",
                "2026/10/19/sample.mp3", 5L, "audio/mpeg", MD5, UPLOADER_ID, null);
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(info);
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(HttpHeaders.RANGE, "bytes=0-0,0-0,0-0,0-0,0-0,0-0,0-0,0-0,0-0"))
                .andExpect(status().isOk())
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, 5L));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：多段 Range 与失效 If-Range 时回落 200 全量")
    void previewWithMultipleRangesAndStaleIfRangeShouldReturnFullContent() throws Exception {
        FileInfoResult info = new FileInfoResult(FILE_ID, "sample.mp3", "sample.mp3", "bluewhale",
                "2026/10/19/sample.mp3", 5L, "audio/mpeg", MD5, UPLOADER_ID, null);
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(info);
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(HttpHeaders.RANGE, "bytes=0-1,3-4")
                        .header(HttpHeaders.IF_RANGE, "\"stale\""))
                .andExpect(status().isOk())
                .andExpect(header().doesNotExist(HttpHeaders.CONTENT_RANGE));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：If-Range 与当前 ETag 不一致时回落 200 全量")
    void previewWithStaleIfRangeShouldReturnFullContent() throws Exception {
        FileInfoResult info = new FileInfoResult(FILE_ID, "sample.mp3", "sample.mp3", "bluewhale",
                "2026/10/19/sample.mp3", 5L, "audio/mpeg", MD5, UPLOADER_ID, null);
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(info);
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(HttpHeaders.RANGE, "bytes=1-2")
                        .header(HttpHeaders.IF_RANGE, "\"stale-etag\""))
                .andExpect(status().isOk())
                .andExpect(header().longValue(HttpHeaders.CONTENT_LENGTH, 5L))
                .andExpect(header().doesNotExist(HttpHeaders.CONTENT_RANGE));
    }

    @Test
    @DisplayName("POST /file/v1/upload/rapid：MD5 格式非法时校验失败且不调用服务")
    void rapidUploadShouldRejectInvalidMd5() throws Exception {
        mockMvc.perform(post("/file/v1/upload/rapid")
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fileName\":\"copy.pdf\",\"md5\":\"not-a-md5\",\"size\":123}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.PARAM_ERROR.getCode()));

        verify(fileInfoService, never()).rapidUpload(any(RapidUploadCommand.class));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：SVG 可内嵌脚本，强制回落 attachment")
    void previewSvgShouldFallbackToAttachment() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("image/svg+xml"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("<svg/>".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("attachment")));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：text/html 可执行内联脚本，强制回落 attachment")
    void previewTextHtmlShouldFallbackToAttachment() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false)).thenReturn(fileInfo("text/html"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("<script/>".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("attachment")));
    }

    @Test
    @DisplayName("GET /file/v1/{id}/preview：带参数的 text/plain 忽略参数后仍 inline")
    void previewShouldIgnoreMediaTypeParameters() throws Exception {
        when(fileInfoService.getDetail(FILE_ID, UPLOADER_ID, false))
                .thenReturn(fileInfo("text/plain; charset=utf-8"));
        when(fileInfoService.openContent(FILE_ID, UPLOADER_ID, false))
                .thenReturn(new ByteArrayInputStream("hello".getBytes(StandardCharsets.UTF_8)));

        mockMvc.perform(get("/file/v1/{id}/preview", FILE_ID)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_DISPOSITION, containsString("inline")));
    }

    @Test
    @DisplayName("POST /file/v1/upload：超出全局默认上限时拒绝且不读取内容、不调用服务")
    void uploadShouldRejectOversizeFileBeforeReading() throws Exception {
        fileProperties.setMaxSizeBytes(10L);
        MockMultipartFile file = new MockMultipartFile("file", "big.bin",
                "application/octet-stream", new byte[11]);

        mockMvc.perform(multipart("/file/v1/upload").file(file)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.PARAM_ERROR.getCode()))
                .andExpect(jsonPath("$.message").value("文件大小超出普通上传上限，请使用分片上传接口"));

        verify(fileInfoService, never()).upload(any(UploadFileCommand.class));
    }

    @Test
    @DisplayName("POST /file/v1/upload：未超限时按权限码配额口径委托服务")
    void uploadShouldDelegateWithPermissionLimits() throws Exception {
        fileProperties.setMaxSizeBytes(10L);
        when(fileInfoService.upload(any(UploadFileCommand.class)))
                .thenReturn(new FileUploadResult(31L, "stored.bin", "small.bin", "bluewhale",
                        "2026/10/19/stored.bin", 10L, "application/octet-stream", MD5));
        MockMultipartFile file = new MockMultipartFile("file", "small.bin",
                "application/octet-stream", new byte[10]);

        mockMvc.perform(multipart("/file/v1/upload").file(file)
                        .header(WebHeaders.USER_ID, String.valueOf(UPLOADER_ID))
                        .header(WebHeaders.PERMISSION_CODES, "sys:video:upload"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(ErrorCode.SUCCESS.getCode()))
                .andExpect(jsonPath("$.data.id").value(31));

        ArgumentCaptor<UploadFileCommand> captor = ArgumentCaptor.forClass(UploadFileCommand.class);
        verify(fileInfoService).upload(captor.capture());
        assertEquals(UPLOADER_ID, captor.getValue().uploaderId());
        assertEquals(new UploadLimits(2147483648L, 8589934592L), captor.getValue().limits());
    }
}
