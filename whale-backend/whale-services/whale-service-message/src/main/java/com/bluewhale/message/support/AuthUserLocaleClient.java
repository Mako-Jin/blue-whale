package com.bluewhale.message.support;

import com.bluewhale.common.core.i18n.LocaleSupport;
import com.bluewhale.common.internaltoken.InternalTokenSupport;
import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.message.config.MessageLocaleProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;

/**
 * auth 用户语言内网客户端：批量读取用户生效语言。
 *
 * <p>调用 {@code POST /user/v1/internal/config/locale/batch-resolve}（网关 403、
 * auth permitAll、X-Internal-Token），带 {@code X-Tenant-Id} 租户上下文。语言是展示层
 * 旁路：任何失败折算成「未配置」，由调用方回落默认语言——绝不能像接收人组那样拒绝发送，
 * 否则一次 auth 抖动会把所有通知拦下来。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class AuthUserLocaleClient {

    /** auth 批量语言解析路径 */
    private static final String BATCH_RESOLVE_PATH = "/user/v1/internal/config/locale/batch-resolve";

    private final MessageLocaleProperties properties;

    private final ObjectMapper objectMapper;

    /** 测试注入的客户端；为空时按内网令牌现场创建 */
    private final RestClient client;

    /**
     * 生产用构造：客户端按 {@link InternalTokenSupport} 当前配置现场创建。
     *
     * @param properties   语言解析配置
     * @param objectMapper JSON 映射器
     */
    @Autowired
    public AuthUserLocaleClient(MessageLocaleProperties properties, ObjectMapper objectMapper) {
        this(properties, objectMapper, null);
    }

    /**
     * 测试用构造：外部传入 RestClient。
     *
     * @param properties   语言解析配置
     * @param objectMapper JSON 映射器
     * @param client       调用客户端（为空表示按内网令牌现场创建）
     */
    AuthUserLocaleClient(MessageLocaleProperties properties, ObjectMapper objectMapper, RestClient client) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.client = client;
    }

    /**
     * 批量解析用户生效语言。
     *
     * @param tenantId 租户 ID（必须）
     * @param userIds  用户 ID 列表（去重后按批次上限切分）
     * @return {userId: 归一化语言}；仅含解析成功项，失败返回空映射（调用方回落默认语言）
     */
    public Map<Long, String> resolveBatch(Long tenantId, List<Long> userIds) {
        if (tenantId == null || userIds == null || userIds.isEmpty()) {
            return Map.of();
        }
        List<Long> distinct = new ArrayList<>(new LinkedHashSet<>(userIds));
        distinct.removeIf(userId -> userId == null || userId <= 0L);
        if (distinct.isEmpty()) {
            return Map.of();
        }
        int batchSize = Math.max(1, properties.getBatchSize());
        Map<Long, String> resolved = new HashMap<>();
        for (int from = 0; from < distinct.size(); from += batchSize) {
            int to = Math.min(from + batchSize, distinct.size());
            resolved.putAll(resolveChunk(tenantId, distinct.subList(from, to)));
        }
        return resolved;
    }

    /**
     * 解析一批用户（不超过 auth 端点上限）。
     *
     * @param tenantId 租户 ID
     * @param userIds  本批用户 ID
     * @return {userId: 语言}；调用或解析失败返回空映射
     */
    private Map<Long, String> resolveChunk(Long tenantId, List<Long> userIds) {
        Map<String, Object> body = new HashMap<>();
        body.put("tenantId", tenantId);
        body.put("userIds", userIds);
        RestClient target = client == null ? InternalTokenSupport.restClient() : client;
        try {
            String raw = target.post()
                    .uri(properties.getAuthBaseUrl() + BATCH_RESOLVE_PATH)
                    .headers(headers -> {
                        headers.set(InternalTokenSupport.headerName(), InternalTokenSupport.token());
                        headers.set(WebHeaders.TENANT_ID, String.valueOf(tenantId));
                    })
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);
            return parseItems(raw);
        } catch (RuntimeException error) {
            // 只记录异常类型与 HTTP 状态码：响应体可能带用户语言原值
            log.warn("用户语言批量解析失败（按默认语言处理）：status={}, errorType={}",
                    httpStatus(error), error.getClass().getSimpleName());
            return Map.of();
        }
    }

    /**
     * 解析 auth 响应信封：{@code code} 非 0 或结构不符时返回空映射。
     *
     * @param raw 原始响应体
     * @return {userId: 归一化语言}
     */
    private Map<Long, String> parseItems(String raw) {
        if (!StringUtils.hasText(raw)) {
            return Map.of();
        }
        try {
            JsonNode root = objectMapper.readTree(raw);
            JsonNode code = root.path("code");
            if (!code.isMissingNode() && code.asInt(-1) != 0) {
                log.warn("用户语言批量解析业务失败：{}", root.path("message").asText(""));
                return Map.of();
            }
            JsonNode data = root.path("data");
            if (!data.isArray()) {
                return Map.of();
            }
            Map<Long, String> locales = new HashMap<>();
            for (JsonNode item : data) {
                long userId = item.path("userId").asLong(-1);
                // auth 已归一，这里再走一次同一口径，避免上游口径漂移（如 zh_CN / en）
                String locale = LocaleSupport.normalize(item.path("locale").asText(""));
                if (userId > 0 && locale != null) {
                    locales.put(userId, locale);
                }
            }
            return locales;
        } catch (Exception error) {
            log.warn("用户语言响应解析失败：errorType={}", error.getClass().getSimpleName());
            return Map.of();
        }
    }

    /**
     * 提取 HTTP 状态码；非 HTTP 异常返回 {@code "-"}。
     *
     * @param error 调用异常
     * @return 状态码文本
     */
    private static String httpStatus(RuntimeException error) {
        if (error instanceof RestClientResponseException responseException) {
            return String.valueOf(responseException.getStatusCode().value());
        }
        return "-";
    }
}
