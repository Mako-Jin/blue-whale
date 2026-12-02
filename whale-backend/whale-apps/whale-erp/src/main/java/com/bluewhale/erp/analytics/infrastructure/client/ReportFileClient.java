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
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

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

    /**
     * 构造内网文件客户端。
     *
     * @param discoveryClient      服务发现
     * @param baseUrl              直连地址（空表示走服务发现）
     * @param serviceName          文件服务注册名
     * @param bucket               导出文件桶
     * @param timeoutSeconds       连接/读取超时秒数
     * @param chunkThresholdBytes  分片上传阈值（字节）
     */
    public ReportFileClient(DiscoveryClient discoveryClient,
                            @Value("${whale.erp.file.base-url:}") String baseUrl,
                            @Value("${whale.erp.file.service-name:whale-service-file}") String serviceName,
                            @Value("${whale.erp.file.bucket:bluewhale-erp-export}") String bucket,
                            @Value("${whale.erp.file.timeout-seconds:30}") long timeoutSeconds,
                            @Value("${whale.erp.file.chunk-threshold-bytes:20971520}") long chunkThresholdBytes) {
        this.discoveryClient = discoveryClient;
        this.baseUrl = StringUtils.hasText(baseUrl) ? trimTrailingSlash(baseUrl) : null;
        this.serviceName = serviceName;
        this.bucket = bucket;
        this.chunkThresholdBytes = chunkThresholdBytes;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(timeoutSeconds));
        factory.setReadTimeout(Duration.ofSeconds(timeoutSeconds));
        this.restClient = InternalTokenSupport.builder().requestFactory(factory).build();
    }

    @Override
    public Long upload(byte[] content, String fileName, Long userId) {
        if (content.length > chunkThresholdBytes) {
            return uploadInChunks(content, fileName, userId);
        }
        return uploadSimple(content, fileName, userId);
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
     * 内网分片上传：init → 逐片 part → complete。
     *
     * @param content  文件字节流
     * @param fileName 文件名
     * @param userId   发起人用户ID
     * @return 文件ID
     */
    private Long uploadInChunks(byte[] content, String fileName, Long userId) {
        Map<String, Object> initData = dataMap(postJson(CHUNK_INIT_PATH,
                Map.of("fileName", fileName, "size", content.length, "bucket", bucket), userId));
        Object uploadIdValue = initData.get("uploadId");
        Object chunkSizeValue = initData.get("chunkSize");
        if (!(uploadIdValue instanceof String uploadId) || !StringUtils.hasText(uploadId)
                || !(chunkSizeValue instanceof Number chunkSizeNumber)
                || chunkSizeNumber.longValue() <= 0) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "文件服务分片初始化响应异常");
        }
        long chunkSize = chunkSizeNumber.longValue();
        int index = 0;
        int offset = 0;
        while (offset < content.length) {
            int length = (int) Math.min(chunkSize, content.length - offset);
            uploadPart(uploadId, index, Arrays.copyOfRange(content, offset, offset + length), userId);
            offset += length;
            index++;
        }
        Map<String, Object> completeData = dataMap(postJson(CHUNK_COMPLETE_PATH,
                Map.of("uploadId", uploadId, "fileName", fileName, "size", content.length, "bucket", bucket),
                userId));
        return extractFileId(completeData);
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
