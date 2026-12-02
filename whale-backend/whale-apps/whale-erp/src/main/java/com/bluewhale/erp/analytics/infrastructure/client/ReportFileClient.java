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
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * whale-file 内网文件端口实现（报表异步导出）。
 *
 * <p>上传走 {@code POST /file/v1/internal/upload}（multipart：{@code file} + {@code bucket}），
 * 下载走 {@code GET /file/v1/internal/{id}/content}；显式携带 {@code X-Tenant-Id}
 * 保证对象键租户前缀正确，上传时携带 {@code X-User-Id} 标记文件归属。</p>
 *
 * <p>配置 {@code whale.erp.file.base-url} 时直连，否则按注册名取第一个实例；
 * 单次普通上传受文件服务大小上限约束，超大导出需改走分片上传（当前未接入）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class ReportFileClient implements ReportFileStorePort {

    /** 内网上传路径 */
    private static final String UPLOAD_PATH = "/file/v1/internal/upload";

    /** 内网内容路径 */
    private static final String CONTENT_PATH = "/file/v1/internal/{id}/content";

    /** 成功业务码 */
    private static final int CODE_SUCCESS = 0;

    private final DiscoveryClient discoveryClient;

    private final RestClient restClient;

    /** 直连地址（配置了则不经服务发现，用于本机联调） */
    private final String baseUrl;

    private final String serviceName;

    private final String bucket;

    /**
     * 构造内网文件客户端。
     *
     * @param discoveryClient 服务发现
     * @param baseUrl         直连地址（空表示走服务发现）
     * @param serviceName     文件服务注册名
     * @param bucket          导出文件桶
     * @param timeoutSeconds  连接/读取超时秒数
     */
    public ReportFileClient(DiscoveryClient discoveryClient,
                            @Value("${whale.erp.file.base-url:}") String baseUrl,
                            @Value("${whale.erp.file.service-name:whale-service-file}") String serviceName,
                            @Value("${whale.erp.file.bucket:bluewhale-erp-export}") String bucket,
                            @Value("${whale.erp.file.timeout-seconds:30}") long timeoutSeconds) {
        this.discoveryClient = discoveryClient;
        this.baseUrl = StringUtils.hasText(baseUrl) ? trimTrailingSlash(baseUrl) : null;
        this.serviceName = serviceName;
        this.bucket = bucket;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(timeoutSeconds));
        factory.setReadTimeout(Duration.ofSeconds(timeoutSeconds));
        this.restClient = InternalTokenSupport.builder().requestFactory(factory).build();
    }

    @Override
    public Long upload(byte[] content, String fileName, Long userId) {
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
        Object fileId = data(response).get("id");
        if (fileId instanceof Number number) {
            return number.longValue();
        }
        if (fileId instanceof String text && !text.isBlank()) {
            return Long.parseLong(text.trim());
        }
        throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "文件服务响应缺少文件ID");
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

    /**
     * 提取响应 data 字段。
     *
     * @param response 响应体
     * @return data 映射
     */
    private static Map<String, Object> data(Map<String, Object> response) {
        if (response == null || !(response.get("code") instanceof Number code)
                || code.intValue() != CODE_SUCCESS
                || !(response.get("data") instanceof Map)) {
            throw ErpErrorCode.exception(ErpErrorCode.REPORT_EXPORT_FAILED, "文件服务响应异常");
        }
        @SuppressWarnings("unchecked")
        Map<String, Object> data = (Map<String, Object>) response.get("data");
        return data;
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
