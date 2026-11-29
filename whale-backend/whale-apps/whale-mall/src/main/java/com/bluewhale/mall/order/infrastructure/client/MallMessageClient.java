package com.bluewhale.mall.order.infrastructure.client;

import com.bluewhale.common.internaltoken.InternalTokenSupport;
import com.bluewhale.common.web.WebHeaders;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * whale-message 内网客户端（支付成功站内信）。
 *
 * <p>只调用 {@code POST /message/v1/internal/send}，且只发站内信（{@code INAPP}）：
 * 支付成功通知在 2026-11-29 定调为「先站内信，邮件/短信后续按渠道扩展」，
 * {@code channels} 是数组，加渠道不需要改模板与调用方结构。</p>
 *
 * <p><b>为什么用模板而不是拼中文</b>：站内信按接收者语言渲染（模板维度见
 * {@code msg_template.locale}），生产者传 {@code templateCode} + {@code payload}
 * 才能让英文用户收到英文；直接传中文标题/正文会把语言固化在生产者侧。</p>
 *
 * <p><b>通知是旁路能力</b>：任何失败（服务不可用、网络异常、业务码非 0）只记录告警，
 * 绝不向上抛——钱已经收了，通知发不出去不能把支付回调打回失败，否则支付方会不断重试。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class MallMessageClient {

    /** 成功业务码 */
    private static final int CODE_SUCCESS = 0;

    /** 站内信渠道：必须与 whale-message 的 {@code MessageChannel.INAPP} 一致 */
    private static final List<String> CHANNELS = List.of("INAPP");

    /** 支付成功模板编码（种子见 whale-message V11 迁移，中英各一份） */
    private static final String TEMPLATE_ORDER_PAID = "MALL_ORDER_PAID";

    /** 业务类型：支付成功（与模板编码区分，落到 msg_record.biz_type 便于按业务检索） */
    private static final String BIZ_TYPE_ORDER_PAID = "mall-order-paid";

    private final DiscoveryClient discoveryClient;

    private final org.springframework.web.client.RestClient restClient;

    /** 直连地址（配置了则不经服务发现，用于本机联调） */
    private final String baseUrl;

    private final String serviceName;

    /** 支付成功通知开关（关掉只影响通知，不影响订单状态） */
    private final boolean orderPaidEnabled;

    /**
     * 构造内网客户端。
     *
     * @param discoveryClient 服务发现
     * @param baseUrl         直连地址（空表示走服务发现）
     * @param serviceName     whale-message 注册名
     * @param orderPaidEnabled 支付成功通知开关
     * @param timeoutSeconds  超时秒数
     */
    public MallMessageClient(DiscoveryClient discoveryClient,
                             @Value("${whale.mall.message.base-url:}") String baseUrl,
                             @Value("${whale.mall.message.service-name:whale-service-message}") String serviceName,
                             @Value("${whale.mall.message.order-paid-enabled:true}") boolean orderPaidEnabled,
                             @Value("${whale.mall.message.timeout-seconds:3}") long timeoutSeconds) {
        this.discoveryClient = discoveryClient;
        this.baseUrl = StringUtils.hasText(baseUrl) ? trimTrailingSlash(baseUrl) : null;
        this.serviceName = serviceName;
        this.orderPaidEnabled = orderPaidEnabled;
        org.springframework.http.client.SimpleClientHttpRequestFactory factory =
                new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(timeoutSeconds));
        factory.setReadTimeout(Duration.ofSeconds(timeoutSeconds));
        this.restClient = InternalTokenSupport.builder().requestFactory(factory).build();
    }

    /**
     * 发送「订单支付成功」站内信（幂等，失败不抛出）。
     *
     * @param tenantId 租户 ID
     * @param orderNo  订单号（同时作为幂等键的业务标识）
     * @param amount   实付金额（元）
     * @param buyerId  买家用户 ID
     */
    public void sendOrderPaid(Long tenantId, String orderNo, BigDecimal amount, Long buyerId) {
        if (!orderPaidEnabled) {
            return;
        }
        if (tenantId == null || buyerId == null || !StringUtils.hasText(orderNo)) {
            log.warn("[MALL] 支付成功通知跳过：订单/SDK 关键参数缺失 orderNo={}, buyerId={}, tenantId={}",
                    orderNo, buyerId, tenantId);
            return;
        }
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("orderNo", orderNo);
            payload.put("amount", amount == null ? "" : amount.toPlainString());

            Map<String, Object> body = new LinkedHashMap<>();
            body.put("tenantId", tenantId);
            body.put("bizType", BIZ_TYPE_ORDER_PAID);
            body.put("bizId", orderNo);
            // 幂等键按订单号：支付方重试时 markPaid 已提前 return，
            // 这里再兜一层，避免将来有别的入口重放回调导致用户收到两条
            body.put("idempotencyKey", BIZ_TYPE_ORDER_PAID + ":" + orderNo);
            body.put("templateCode", TEMPLATE_ORDER_PAID);
            body.put("payload", payload);
            body.put("channels", CHANNELS);
            body.put("recipients", List.of(Map.of("userId", buyerId)));

            Map<?, ?> response = restClient.post()
                    .uri(serviceBaseUrl() + "/message/v1/internal/send")
                    .header(WebHeaders.TENANT_ID, String.valueOf(tenantId))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            Object code = response == null ? null : response.get("code");
            if (!(code instanceof Number number) || number.intValue() != CODE_SUCCESS) {
                log.warn("[MALL] 支付成功站内信发送失败: orderNo={}, buyerId={}, response={}",
                        orderNo, buyerId, response);
            }
        } catch (Exception ex) {
            log.warn("[MALL] 支付成功站内信发送异常: orderNo={}, buyerId={}, error={}",
                    orderNo, buyerId, ex.getMessage());
        }
    }

    /**
     * 解析消息服务基地址：显式 base-url 优先，否则按注册名取第一个实例。
     *
     * @return 服务基地址
     */
    private String serviceBaseUrl() {
        if (baseUrl != null) {
            return baseUrl;
        }
        List<ServiceInstance> instances = discoveryClient.getInstances(serviceName);
        if (instances.isEmpty()) {
            throw new IllegalStateException(serviceName + " 不可用");
        }
        return trimTrailingSlash(instances.get(0).getUri().toString());
    }

    /**
     * 去掉地址末尾斜杠，避免拼出 {@code //message/v1/...}。
     *
     * @param value 地址
     * @return 处理后的地址
     */
    private static String trimTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}
