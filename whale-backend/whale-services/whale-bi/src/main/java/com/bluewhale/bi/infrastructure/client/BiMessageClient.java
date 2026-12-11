package com.bluewhale.bi.infrastructure.client;

import com.bluewhale.bi.config.BiProperties;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.integration.BiMessagePort;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.internaltoken.InternalTokenSupport;
import com.bluewhale.common.web.WebHeaders;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * whale-message 内网发送客户端。
 *
 * <p>调用 {@code POST /message/v1/internal/send}：服务间直连不经网关，靠内网令牌头鉴权，
 * 请求体显式带 {@code tenantId} 与接收人。幂等键由 BI 侧按「订阅ID + 分钟」生成，
 * 重复触发同一条消息由消息服务按 {@code (tenantId, idempotencyKey)} 收敛。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class BiMessageClient implements BiMessagePort {

    /** 内网发送路径 */
    private static final String SEND_PATH = "/message/v1/internal/send";

    /** 成功业务码 */
    private static final int CODE_SUCCESS = 0;

    private final BiProperties properties;

    private final RestClient restClient;

    /**
     * 构造客户端。
     *
     * @param properties BI 配置（提供消息服务地址与超时）
     */
    public BiMessageClient(BiProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.getIntegration().getConnectTimeoutMs());
        factory.setReadTimeout(properties.getIntegration().getReadTimeoutMs());
        this.restClient = InternalTokenSupport.builder().requestFactory(factory).build();
    }

    @Override
    public boolean enabled() {
        return StringUtils.hasText(properties.getIntegration().getMessageBaseUrl());
    }

    @Override
    public String send(Long tenantId, String bizType, String bizId, String idempotencyKey,
                       String title, String content, List<String> channels, List<Long> userIds) {
        if (!enabled()) {
            throw BiErrorCode.exception(BiErrorCode.INTEGRATION_DISABLED, "whale-message 地址未配置");
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("tenantId", tenantId);
        body.put("bizType", bizType);
        body.put("bizId", bizId);
        body.put("idempotencyKey", idempotencyKey);
        body.put("title", title);
        body.put("content", content);
        body.put("channels", channels);
        body.put("recipients", userIds.stream().map(id -> Map.of("userId", id)).toList());
        body.put("priority", "NORMAL");
        body.put("async", true);
        Map<?, ?> response;
        try {
            response = restClient.post()
                    .uri(properties.getIntegration().getMessageBaseUrl() + SEND_PATH)
                    .header(WebHeaders.TENANT_ID, String.valueOf(tenantId))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
        } catch (Exception exception) {
            log.warn("BI 订阅推送调用消息服务失败: subscriptionId={}, reason={}",
                    bizId, exception.getMessage());
            throw new BizException(BiErrorCode.SUBSCRIPTION_SEND_FAILED,
                    "订阅推送失败：消息服务不可用（" + exception.getMessage() + "）");
        }
        Map<?, ?> data = extractData(response);
        Object messageId = data.get("messageId");
        return messageId == null ? "" : String.valueOf(messageId);
    }

    /**
     * 解包统一响应信封。
     *
     * @param response 消息服务响应
     * @return 响应 data（缺失返回空映射）
     */
    private Map<?, ?> extractData(Map<?, ?> response) {
        if (response == null) {
            throw new BizException(BiErrorCode.SUBSCRIPTION_SEND_FAILED, "订阅推送失败：消息服务响应为空");
        }
        Object code = response.get("code");
        if (!(code instanceof Number number) || number.intValue() != CODE_SUCCESS) {
            throw new BizException(BiErrorCode.SUBSCRIPTION_SEND_FAILED,
                    "订阅推送失败：" + response.get("message"));
        }
        Object data = response.get("data");
        return data instanceof Map<?, ?> map ? map : Map.of();
    }
}
