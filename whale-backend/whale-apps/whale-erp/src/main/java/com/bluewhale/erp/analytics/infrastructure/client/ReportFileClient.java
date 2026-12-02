package com.bluewhale.erp.analytics.infrastructure.client;

import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.internaltoken.InternalTokenSupport;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.erp.analytics.application.port.ReportFileStorePort;
import com.bluewhale.erp.common.ErpErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.DigestUtils;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/**
 * whale-file 内网文件端口实现（报表异步导出）。
 *
 * <p>小文件走普通上传 {@code POST /file/v1/internal/upload}；超过
 * {@code whale.erp.file.chunk-threshold-bytes}（默认 20MB）的导出文件走内网分片上传
 * {@code /file/v1/internal/upload/chunk/init|part|complete}，避免单请求体过大。
 * 下载走 {@code GET /file/v1/internal/{id}/content}，过期清理走
 * {@code DELETE /file/v1/internal/{id}}（逻辑删除，由文件服务回收站保留期满后物理清理）。</p>
 *
 * <p>所有请求显式携带 {@code X-Tenant-Id}；上传相关请求另带 {@code X-User-Id} 标记归属。
 * 配置 {@code whale.erp.file.base-url} 时直连，否则按注册名取第一个实例。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class ReportFileClient implements ReportFileStorePort {

    /** 内网上传路径 */
    private static final String UPLOAD_PATH = "/file/v1/internal/upload";

    /** 内网秒传路径 */
    private static final String RAPID_PATH = "/file/v1/internal/upload/rapid";

    /** 内网分片初始化路径 */
    private static final String CHUNK_INIT_PATH = "/file/v1/internal/upload/chunk/init";

    /** 内网分片上传路径 */
    private static final String CHUNK_PART_PATH = "/file/v1/internal/upload/chunk/part";

    /** 内网分片完成路径 */
    private static final String CHUNK_COMPLETE_PATH = "/file/v1/internal/upload/chunk/complete";

    /** 内网内容路径 */
    private static final String CONTENT_PATH = "/file/v1/internal/{id}/content";

    /** 内网删除路径 */
    private static final String DELETE_PATH = "/file/v1/internal/{id}";

    /** 成功业务码 */
    private static final int CODE_SUCCESS = 0;

    private final DiscoveryClient discoveryClient;

    private final RestClient restClient;

    /** 直连地址（配置了则不经服务发现，用于本机联调） */
    private final String baseUrl;

    private final String serviceName;

    private final String bucket;

    /** 超过该字节数走分片上传 */
    private final long chunkThresholdBytes;

    /** 分片上传失败后的最大续传重试次数 */
    private final int chunkMaxRetries;

    /** 分片并发上传线程数 */
    private final int chunkConcurrency;

    /**
     * 构造内网文件客户端。
     *
     * @param discoveryClient      服务发现
     * @param baseUrl              直连地址（空表示走服务发现）
     * @param serviceName          文件服务注册名
     * @param bucket               导出文件桶
     * @param timeoutSeconds       连接/读取超时秒数
     * @param chunkThresholdBytes  分片上传阈值（字节）
     * @param chunkMaxRetries      分片失败后续传重试次数
     * @param chunkConcurrency     分片并发上传线程数
     */
    public ReportFileClient(DiscoveryClient discoveryClient,
                            @Value("${whale.erp.file.base-url:}") String baseUrl,
                            @Value("${whale.erp.file.service-name:whale-service-file}") String serviceName,
                            @Value("${whale.erp.file.bucket:bluewhale-erp-export}") String bucket,
                            @Value("${whale.erp.file.timeout-seconds:30}") long timeoutSeconds,
                            @Value("${whale.erp.file.chunk-threshold-bytes:20971520}") long chunkThresholdBytes,
                            @Value("${whale.erp.file.chunk-max-retries:3}") int chunkMaxRetries,
                            @Value("${whale.erp.file.chunk-concurrency:3}") int chunkConcurrency) {
        this.discoveryClient = discoveryClient;
        this.baseUrl = StringUtils.hasText(baseUrl) ? trimTrailingSlash(baseUrl) : null;
        this.serviceName = serviceName;
        this.bucket = bucket;
        this.chunkThresholdBytes = chunkThresholdBytes;
        this.chunkMaxRetries = Math.max(chunkMaxRetries, 0);
        this.chunkConcurrency = Math.max(chunkConcurrency, 1);
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(timeoutSeconds));
        factory.setReadTimeout(Duration.ofSeconds(timeoutSeconds));
        this.restClient = InternalTokenSupport.builder().requestFactory(factory).build();
    }

    @Override
    public Long upload(byte[] content, String fileName, Long userId) {
        String md5 = DigestUtils.md5DigestAsHex(content);
        Long rapidFileId = tryRapidUpload(content.length, fileName, md5, userId);
        if (rapidFileId != null) {
            log.info("[ERP] 报表导出文件命中秒传: fileName={}, fileId={}", fileName, rapidFileId);
            return rapidFileId;
        }
        if (content.length > chunkThresholdBytes) {
            return uploadInChunks(content, fileName, userId, md5);
        }
        return uploadSimple(content, fileName, userId);
    }

    /**
     * 秒传探测：命中时直接复用已有文件，未命中或探测失败返回 {@code null} 继续正常上传。
     *
     * @param size     文件字节数
     * @param fileName 文件名
     * @param md5      文件 MD5
     * @param userId   发起人用户ID
     * @return 命中的文件ID；未命中返回 {@code null}
     */
    private Long tryRapidUpload(long size, String fileName, String md5, Long userId) {
        try {
            Map<String, Object> data = dataMap(postJson(RAPID_PATH,
                    Map.of("fileName", fileName, "md5", md5, "size", size), userId));
            if (!Boolean.TRUE.equals(data.get("hit"))) {
                return null;
            }
            Object file = data.get("file");
            if (file instanceof Map<?, ?> fileMap) {
                Map<String, Object> fileData = new java.util.LinkedHashMap<>();
                fileMap.forEach((key, value) -> fileData.put(String.valueOf(key), value));
                return extractFileId(fileData);
            }
            return null;
        } catch (Exception exception) {
            log.debug("[ERP] 秒传探测不可用，转普通上传: fileName={}, error={}", fileName, exception.getMessage());
            return null;
        }
    }

    @Override
    public byte[] download(Long fileId) {
        try {
            return restClient.get()
                    .uri(serviceBaseUrl() + CONTENT_PATH, fileId)
                    .header(WebHeaders.TENANT_ID, tenantHeader())
                    .retrieve()
                    .body(byte[].class);
        } catch (Exception exception) {
            log.warn("[ERP] 报表导出文件下载失败: fileId={}, error={}", fileId, exception.getMessage());
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED,
                    "读取导出文件失败: " + exception.getMessage());
        }
    }

    @Override
    public void delete(Long fileId) {
        try {
            restClient.delete()
                    .uri(serviceBaseUrl() + DELETE_PATH, fileId)
                    .header(WebHeaders.TENANT_ID, tenantHeader())
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException.NotFound exception) {
            log.debug("[ERP] 报表导出文件已不存在，跳过删除: fileId={}", fileId);
        } catch (Exception exception) {
            log.warn("[ERP] 报表导出文件删除失败: fileId={}, error={}", fileId, exception.getMessage());
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED,
                    "删除导出文件失败: " + exception.getMessage());
        }
    }

    /**
     * 普通 multipart 上传。
     *
     * @param content  文件字节流
     * @param fileName 文件名
     * @param userId   发起人用户ID
     * @return 文件ID
     */
    private Long uploadSimple(byte[] content, String fileName, Long userId) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", new ByteArrayResource(content) {
            @Override
            public String getFilename() {
                return fileName;
            }
        });
        body.add("bucket", bucket);
        Map<String, Object> response;
        try {
            response = restClient.post()
                    .uri(serviceBaseUrl() + UPLOAD_PATH)
                    .header(WebHeaders.TENANT_ID, tenantHeader())
                    .header(WebHeaders.USER_ID, String.valueOf(userId == null ? 0L : userId))
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
        } catch (BizException exception) {
            throw exception;
        } catch (Exception exception) {
            log.warn("[ERP] 报表导出文件上传失败: fileName={}, error={}", fileName, exception.getMessage());
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED,
                    "上传导出文件失败: " + exception.getMessage());
        }
        return extractFileId(dataMap(response));
    }

    /**
     * 内网分片上传：按内容指纹复用会话（断点续传）→ 并发补传缺失分片 → complete。
     *
     * <p>uploadId 由「文件名 + 大小 + MD5」确定性生成：同一次导出的重试会复用同一会话，
     * 文件服务按会话返回已上传分片索引，客户端只补传缺失分片；缺失分片按
     * {@code whale.erp.file.chunk-concurrency} 并发上传，任一分片失败后重新 init 刷新进度
     * 再续传，最多重试 {@code whale.erp.file.chunk-max-retries} 次。</p>
     *
     * @param content  文件字节流
     * @param fileName 文件名
     * @param userId   发起人用户ID
     * @param md5      文件 MD5
     * @return 文件ID
     */
    private Long uploadInChunks(byte[] content, String fileName, Long userId, String md5) {
        String uploadId = resumeUploadId(fileName, content.length, md5);
        Map<String, Object> initData = initChunk(uploadId, content.length, fileName, userId);
        long chunkSize = chunkSizeOf(initData);
        Set<Integer> uploaded = new HashSet<>(indexesOf(initData.get("uploadedIndexes")));
        if (!uploaded.isEmpty()) {
            log.info("[ERP] 报表导出分片续传：uploadId={}, 已传分片={}", uploadId, uploaded.size());
        }
        int total = (int) ((content.length + chunkSize - 1) / chunkSize);
        int retries = 0;
        while (true) {
            List<Integer> missing = new ArrayList<>();
            for (int index = 0; index < total; index++) {
                if (!uploaded.contains(index)) {
                    missing.add(index);
                }
            }
            if (missing.isEmpty()) {
                break;
            }
            RuntimeException failure = uploadPartsConcurrently(uploadId, content, chunkSize, missing, userId);
            if (failure == null) {
                break;
            }
            if (retries >= chunkMaxRetries) {
                throw failure;
            }
            retries++;
            log.warn("[ERP] 分片上传中断，刷新进度后继续: uploadId={}, retry={}, error={}",
                    uploadId, retries, failure.getMessage());
            uploaded = new HashSet<>(indexesOf(initChunk(uploadId, content.length, fileName, userId)
                    .get("uploadedIndexes")));
        }
        Map<String, Object> completeData = dataMap(postJson(CHUNK_COMPLETE_PATH,
                Map.of("uploadId", uploadId, "fileName", fileName, "size", content.length, "bucket", bucket),
                userId));
        return extractFileId(completeData);
    }

    /**
     * 并发上传一批缺失分片；全部成功返回 {@code null}，否则返回首个失败原因。
     *
     * <p>任一分片失败会取消其余任务，交由上层重新 init 刷新进度后继续，避免重复补传。</p>
     *
     * @param uploadId  上传会话 ID
     * @param content   文件字节流
     * @param chunkSize 分片字节数
     * @param indexes   待上传分片索引
     * @param userId    发起人用户ID
     * @return 首个失败原因；全部成功返回 {@code null}
     */
    private RuntimeException uploadPartsConcurrently(String uploadId, byte[] content, long chunkSize,
                                                     List<Integer> indexes, Long userId) {
        int threads = Math.max(1, Math.min(chunkConcurrency, indexes.size()));
        ExecutorService executor = Executors.newFixedThreadPool(threads);
        List<Future<?>> futures = new ArrayList<>(indexes.size());
        try {
            for (int index : indexes) {
                futures.add(executor.submit(() -> {
                    long start = index * chunkSize;
                    int end = (int) Math.min(start + chunkSize, content.length);
                    uploadPart(uploadId, index, Arrays.copyOfRange(content, (int) start, end), userId);
                }));
            }
            for (Future<?> future : futures) {
                try {
                    future.get();
                } catch (ExecutionException exception) {
                    futures.forEach(pending -> pending.cancel(true));
                    Throwable cause = exception.getCause();
                    return cause instanceof RuntimeException runtime
                            ? runtime : new IllegalStateException("分片上传失败", cause);
                }
            }
            return null;
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            futures.forEach(pending -> pending.cancel(true));
            return new IllegalStateException("分片上传被中断", exception);
        } finally {
            executor.shutdownNow();
        }
    }

    /**
     * 生成确定性上传会话 ID：同一次导出重试复用同一会话，实现跨调用断点续传。
     *
     * @param fileName 文件名
     * @param size     文件字节数
     * @param md5      文件 MD5
     * @return 标准 UUID 字符串
     */
    static String resumeUploadId(String fileName, long size, String md5) {
        String seed = fileName + "|" + size + "|" + md5;
        return UUID.nameUUIDFromBytes(seed.getBytes(StandardCharsets.UTF_8)).toString();
    }

    /**
     * 初始化分片上传会话（传入 uploadId 时保留已上传分片）。
     *
     * @param uploadId 上传会话 ID
     * @param size     文件字节数
     * @param fileName 文件名
     * @param userId   发起人用户ID
     * @return data 映射
     */
    private Map<String, Object> initChunk(String uploadId, long size, String fileName, Long userId) {
        return dataMap(postJson(CHUNK_INIT_PATH, Map.of("fileName", fileName, "size", size,
                "bucket", bucket, "uploadId", uploadId), userId));
    }

    /**
     * 从初始化响应中解析分片大小。
     *
     * @param initData 初始化 data 映射
     * @return 分片字节数
     */
    private static long chunkSizeOf(Map<String, Object> initData) {
        Object chunkSizeValue = initData.get("chunkSize");
        if (!(chunkSizeValue instanceof Number chunkSizeNumber) || chunkSizeNumber.longValue() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "文件服务分片初始化响应异常");
        }
        return chunkSizeNumber.longValue();
    }

    /**
     * 解析已上传分片索引集合。
     *
     * @param value 响应中的 uploadedIndexes
     * @return 索引集合
     */
    private static Set<Integer> indexesOf(Object value) {
        Set<Integer> indexes = new HashSet<>();
        if (value instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Number number) {
                    indexes.add(number.intValue());
                }
            }
        }
        return indexes;
    }

    /**
     * 上传单个分片。
     *
     * @param uploadId 上传会话 ID
     * @param index    分片索引
     * @param part     分片字节
     * @param userId   发起人用户ID
     */
    private void uploadPart(String uploadId, int index, byte[] part, Long userId) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", new ByteArrayResource(part) {
            @Override
            public String getFilename() {
                return "part-" + index;
            }
        });
        try {
            Map<String, Object> response = restClient.post()
                    .uri(serviceBaseUrl() + CHUNK_PART_PATH + "?uploadId={uploadId}&index={index}",
                            uploadId, index)
                    .header(WebHeaders.TENANT_ID, tenantHeader())
                    .header(WebHeaders.USER_ID, String.valueOf(userId == null ? 0L : userId))
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
            ensureSuccess(response);
        } catch (BizException exception) {
            throw exception;
        } catch (Exception exception) {
            log.warn("[ERP] 报表导出分片上传失败: uploadId={}, index={}, error={}",
                    uploadId, index, exception.getMessage());
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED,
                    "上传导出分片失败: " + exception.getMessage());
        }
    }

    /**
     * 发送 JSON 请求并返回响应体。
     *
     * @param path   路径
     * @param body   请求体
     * @param userId 发起人用户ID
     * @return 响应体
     */
    private Map<String, Object> postJson(String path, Object body, Long userId) {
        try {
            return restClient.post()
                    .uri(serviceBaseUrl() + path)
                    .header(WebHeaders.TENANT_ID, tenantHeader())
                    .header(WebHeaders.USER_ID, String.valueOf(userId == null ? 0L : userId))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
        } catch (BizException exception) {
            throw exception;
        } catch (Exception exception) {
            log.warn("[ERP] 报表导出文件分片请求失败: path={}, error={}", path, exception.getMessage());
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED,
                    "分片上传请求失败: " + exception.getMessage());
        }
    }

    /**
     * 校验响应业务码成功。
     *
     * @param response 响应体
     */
    private static void ensureSuccess(Map<String, Object> response) {
        if (response == null || !(response.get("code") instanceof Number code)
                || code.intValue() != CODE_SUCCESS) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "文件服务响应异常");
        }
    }

    /**
     * 提取响应 data 映射。
     *
     * @param response 响应体
     * @return data 映射
     */
    private static Map<String, Object> dataMap(Map<String, Object> response) {
        ensureSuccess(response);
        if (!(response.get("data") instanceof Map)) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "文件服务响应缺少数据");
        }
        @SuppressWarnings("unchecked")
        Map<String, Object> data = (Map<String, Object>) response.get("data");
        return data;
    }

    /**
     * 从 data 中提取文件ID。
     *
     * @param data data 映射
     * @return 文件ID
     */
    private static Long extractFileId(Map<String, Object> data) {
        Object fileId = data.get("id");
        if (fileId instanceof Number number) {
            return number.longValue();
        }
        if (fileId instanceof String text && !text.isBlank()) {
            return Long.parseLong(text.trim());
        }
        throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "文件服务响应缺少文件ID");
    }

    /**
     * 解析租户头，后台线程缺失时回落平台默认租户。
     *
     * @return 租户头值
     */
    private static String tenantHeader() {
        Long tenantId = TenantContext.get();
        return String.valueOf(tenantId == null ? TenantContext.DEFAULT_TENANT_ID : tenantId);
    }

    /**
     * 解析文件服务基地址：显式 base-url 优先，否则按注册名取第一个实例。
     *
     * @return 服务基地址
     */
    private String serviceBaseUrl() {
        if (baseUrl != null) {
            return baseUrl;
        }
        List<ServiceInstance> instances = discoveryClient.getInstances(serviceName);
        if (instances.isEmpty()) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, serviceName + " 不可用");
        }
        return trimTrailingSlash(instances.get(0).getUri().toString());
    }

    /**
     * 去掉地址末尾斜杠，避免拼出 {@code //file/v1/...}。
     *
     * @param value 地址
     * @return 处理后的地址
     */
    private static String trimTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}
