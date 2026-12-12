package com.bluewhale.bi.infrastructure.client;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.integration.BiFilePort;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.internaltoken.InternalTokenSupport;
import com.bluewhale.common.web.WebHeaders;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.Map;

/**
 * whale-service-file 内网文件客户端。
 *
 * <p>上传走 {@code POST /file/v1/internal/upload}（multipart：{@code file} + {@code bucket}），
 * 读取走 {@code GET /file/v1/internal/{id}/content}。两条都是内网端点，外部经网关不可达；
 * 上传时显式带 {@code X-Tenant-Id} 与 {@code X-User-Id}，保证 objectKey 租户前缀与文件归属正确。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class BiFileClient implements BiFilePort {

    /** 内网上传路径 */
    private static final String UPLOAD_PATH = "/file/v1/internal/upload";

    /** 内网内容路径 */
    private static final String CONTENT_PATH = "/file/v1/internal/{id}/content";

    /** 内网删除路径 */
    private static final String DELETE_PATH = "/file/v1/internal/{id}";

    /** 成功业务码 */
    private static final int CODE_SUCCESS = 0;

    private final BiProperties properties;

    private final RestClient restClient;

    /**
     * 构造客户端。
     *
     * @param properties BI 配置（提供文件服务地址、桶名与超时）
     */
    public BiFileClient(BiProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.getIntegration().getConnectTimeoutMs());
        factory.setReadTimeout(properties.getIntegration().getReadTimeoutMs());
        this.restClient = InternalTokenSupport.builder().requestFactory(factory).build();
    }

    @Override
    public boolean enabled() {
        return StringUtils.hasText(properties.getIntegration().getFileBaseUrl());
    }

    @Override
    public long upload(byte[] content, String fileName, Long userId) {
        if (!enabled()) {
            throw BiErrorCode.exception(BiErrorCode.INTEGRATION_DISABLED, "whale-service-file 地址未配置");
        }
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        ByteArrayResource resource = new ByteArrayResource(content) {
            @Override
            public String getFilename() {
                return fileName;
            }
        };
        HttpHeaders partHeaders = new HttpHeaders();
        partHeaders.setContentType(MediaType.parseMediaType(contentType(fileName)));
        body.add("file", new HttpEntity<>(resource, partHeaders));
        body.add("bucket", properties.getIntegration().getFileBucket());
        Map<String, Object> response;
        try {
            response = restClient.post()
                    .uri(properties.getIntegration().getFileBaseUrl() + UPLOAD_PATH)
                    .header(WebHeaders.USER_ID, String.valueOf(userId == null ? 1L : userId))
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
        } catch (Exception exception) {
            log.warn("BI 导出文件上传失败: fileName={}, reason={}", fileName, exception.getMessage());
            throw new BizException(BiErrorCode.EXPORT_FILE_FAILED,
                    "导出文件上传失败：" + exception.getMessage());
        }
        return fileId(response);
    }

    @Override
    public byte[] download(Long fileId) {
        if (!enabled()) {
            throw BiErrorCode.exception(BiErrorCode.INTEGRATION_DISABLED, "whale-service-file 地址未配置");
        }
        try {
            return restClient.get()
                    .uri(properties.getIntegration().getFileBaseUrl() + CONTENT_PATH, fileId)
                    .retrieve()
                    .body(byte[].class);
        } catch (Exception exception) {
            log.warn("BI 导出文件读取失败: fileId={}, reason={}", fileId, exception.getMessage());
            throw new BizException(BiErrorCode.EXPORT_FILE_FAILED,
                    "导出文件读取失败：" + exception.getMessage());
        }
    }

    /**
     * 删除文件：走文件服务内网 {@code DELETE /file/v1/internal/{id}}（管理视角逻辑删除）。
     *
     * <p>文件已被人工删除时返回业务失败，这里只记日志不抛：保留期清理的目的是清垃圾，
     * 文件不存在即已达目的，不该让整批清理失败。</p>
     *
     * @param fileId 文件ID
     */
    @Override
    public void delete(Long fileId) {
        if (!enabled() || fileId == null) {
            return;
        }
        try {
            restClient.delete()
                    .uri(properties.getIntegration().getFileBaseUrl() + DELETE_PATH, fileId)
                    .retrieve()
                    .toBodilessEntity();
        } catch (Exception exception) {
            log.warn("BI 导出文件删除失败: fileId={}, reason={}", fileId, exception.getMessage());
        }
    }

    /**
     * 按文件名后缀判定上传类型（文件服务保存 multipart part 的 Content-Type）。
     *
     * @param fileName 文件名
     * @return 内容类型
     */
    private String contentType(String fileName) {
        if (fileName != null && fileName.toLowerCase(java.util.Locale.ROOT).endsWith(".xlsx")) {
            return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        }
        if (fileName != null && fileName.toLowerCase(java.util.Locale.ROOT).endsWith(".csv")) {
            return "text/csv;charset=UTF-8";
        }
        return MediaType.APPLICATION_OCTET_STREAM_VALUE;
    }

    /**
     * 解包响应 data 并取文件ID。
     *
     * @param response 文件服务响应
     * @return 文件ID
     */
    private long fileId(Map<String, Object> response) {
        if (response == null || !(response.get("code") instanceof Number code)
                || code.intValue() != CODE_SUCCESS || !(response.get("data") instanceof Map<?, ?> data)) {
            String message = response == null ? "空响应" : String.valueOf(response.get("message"));
            throw new BizException(BiErrorCode.EXPORT_FILE_FAILED, "导出文件上传失败：" + message);
        }
        Object fileId = data.get("id");
        if (fileId instanceof Number number) {
            return number.longValue();
        }
        if (fileId instanceof String text && StringUtils.hasText(text)) {
            return Long.parseLong(text.trim());
        }
        throw new BizException(BiErrorCode.EXPORT_FILE_FAILED, "导出文件上传失败：响应缺少文件ID");
    }
}
