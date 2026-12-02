package com.bluewhale.erp.analytics.infrastructure.client;

import com.bluewhale.common.internaltoken.InternalTokenSupport;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.common.web.WebHeaders;
import com.bluewhale.erp.analytics.domain.model.ReportDefinition;
import com.bluewhale.erp.analytics.domain.model.ReportSchedule;
import com.bluewhale.erp.analytics.domain.port.ReportNotificationPort;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.client.discovery.DiscoveryClient;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * 报表计划执行通知客户端（whale-message 内网发送）。
 *
 * <p>只调用 {@code POST /message/v1/internal/send}，用模板 {@code ERP_REPORT_SCHEDULE_RUN}
 * 按接收者语言渲染。渠道口径：{@code INTERNAL} → {@code INAPP}（接收人填用户 ID）、
 * {@code MESSAGE} → {@code IM}（接收人填用户 ID）、{@code EMAIL} → {@code EMAIL}（接收人填邮箱）。</p>
 *
 * <p><b>通知是旁路能力</b>：服务不可用、网络异常或业务码非 0 时返回 {@code false}，
 * 由通知重试队列退避重投，绝不向上抛，避免通知失败把已完成的计划执行打回失败。
 * 关闭开关、渠道或接收人无效视为无需投递，返回 {@code true}。</p>
 *
 * <p><b>租户</b>：手动执行时取当前租户；后台调度线程没有租户上下文，回落到平台默认租户，
 * 与调度器当前「单实例、无分布式锁」的边界一致。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class ReportNotificationClient implements ReportNotificationPort {

    /** 成功业务码 */
    private static final int CODE_SUCCESS = 0;

    /** 站内信渠道（与消息服务 {@code MessageChannel.INAPP} 一致） */
    private static final List<String> CHANNEL_INAPP = List.of("INAPP");

    /** 邮件渠道（与消息服务 {@code MessageChannel.EMAIL} 一致） */
    private static final List<String> CHANNEL_EMAIL = List.of("EMAIL");

    /** IM 渠道（与消息服务 {@code MessageChannel.IM} 一致） */
    private static final List<String> CHANNEL_IM = List.of("IM");

    /** ERP 计划渠道：站内 */
    private static final String INTERNAL_CODE = "INTERNAL";

    /** ERP 计划渠道：邮件 */
    private static final String EMAIL_CODE = "EMAIL";

    /** ERP 计划渠道：消息 */
    private static final String MESSAGE_CODE = "MESSAGE";

    /** 通知模板编码（种子见 whale-message V14 迁移，中英各一份） */
    private static final String TEMPLATE_CODE = "ERP_REPORT_SCHEDULE_RUN";

    /** 业务类型，落到 {@code msg_record.biz_type} 便于按业务检索 */
    private static final String BIZ_TYPE = "erp-report-schedule";

    /** 执行时间展示格式 */
    private static final DateTimeFormatter RUN_TIME_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    /** 幂等键时间后缀格式（精确到秒，允许同一计划同日多次手动执行各成一条） */
    private static final DateTimeFormatter IDEMPOTENCY_TIME_FORMAT = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    /** 接收人分隔符：逗号、分号与空白 */
    private static final Pattern RECIPIENT_SPLIT = Pattern.compile("[,;\\s]+");

    private final DiscoveryClient discoveryClient;

    private final RestClient restClient;

    /** 直连地址（配置了则不经服务发现，用于本机联调） */
    private final String baseUrl;

    private final String serviceName;

    /** 通知开关（关掉只停推送，不影响计划执行与顺延） */
    private final boolean enabled;

    /**
     * 构造内网客户端。
     *
     * @param discoveryClient 服务发现
     * @param baseUrl         直连地址（空表示走服务发现）
     * @param serviceName     消息服务注册名
     * @param enabled         通知开关
     * @param timeoutSeconds  超时秒数
     */
    public ReportNotificationClient(DiscoveryClient discoveryClient,
                                    @Value("${whale.erp.message.base-url:}") String baseUrl,
                                    @Value("${whale.erp.message.service-name:whale-service-message}") String serviceName,
                                    @Value("${whale.erp.message.enabled:true}") boolean enabled,
                                    @Value("${whale.erp.message.timeout-seconds:3}") long timeoutSeconds) {
        this.discoveryClient = discoveryClient;
        this.baseUrl = StringUtils.hasText(baseUrl) ? trimTrailingSlash(baseUrl) : null;
        this.serviceName = serviceName;
        this.enabled = enabled;
        org.springframework.http.client.SimpleClientHttpRequestFactory factory =
                new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(timeoutSeconds));
        factory.setReadTimeout(Duration.ofSeconds(timeoutSeconds));
        this.restClient = InternalTokenSupport.builder().requestFactory(factory).build();
    }

    @Override
    public boolean notifyExecuted(ReportSchedule schedule, ReportDefinition report, LocalDateTime runTime) {
        if (!enabled) {
            return true;
        }
        List<String> channels = channelsOf(schedule.getChannel());
        List<Map<String, Object>> recipients = recipientsOf(schedule.getChannel(), schedule.getRecipients());
        if (channels.isEmpty() || recipients.isEmpty()) {
            log.warn("[ERP] 报表计划通知跳过：渠道或接收人不可用 scheduleNo={}, channel={}, recipients={}",
                    schedule.getScheduleNo(), schedule.getChannel(), schedule.getRecipients());
            return true;
        }
        long tenantId = currentTenantId();
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("tenantId", tenantId);
            body.put("bizType", BIZ_TYPE);
            body.put("bizId", schedule.getScheduleNo());
            body.put("idempotencyKey", BIZ_TYPE + ":" + schedule.getScheduleNo() + ":"
                    + runTime.format(IDEMPOTENCY_TIME_FORMAT));
            body.put("templateCode", TEMPLATE_CODE);
            body.put("payload", payloadOf(schedule, report, runTime));
            body.put("channels", channels);
            body.put("recipients", recipients);

            Map<?, ?> response = restClient.post()
                    .uri(serviceBaseUrl() + "/message/v1/internal/send")
                    .header(WebHeaders.TENANT_ID, String.valueOf(tenantId))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            Object code = response == null ? null : response.get("code");
            if (!(code instanceof Number number) || number.intValue() != CODE_SUCCESS) {
                log.warn("[ERP] 报表计划通知发送失败: scheduleNo={}, response={}",
                        schedule.getScheduleNo(), response);
                return false;
            }
            return true;
        } catch (Exception exception) {
            log.warn("[ERP] 报表计划通知发送异常: scheduleNo={}, error={}",
                    schedule.getScheduleNo(), exception.getMessage());
            return false;
        }
    }

    /**
     * 按 ERP 渠道解析消息服务渠道码。
     *
     * @param channel ERP 渠道
     * @return 消息服务渠道码；未知渠道返回空列表
     */
    private List<String> channelsOf(String channel) {
        if (INTERNAL_CODE.equals(channel)) {
            return CHANNEL_INAPP;
        }
        if (EMAIL_CODE.equals(channel)) {
            return CHANNEL_EMAIL;
        }
        if (MESSAGE_CODE.equals(channel)) {
            return CHANNEL_IM;
        }
        return List.of();
    }

    /**
     * 解析接收人：邮件渠道取邮箱，其余渠道取用户 ID。
     *
     * @param channel ERP 渠道
     * @param raw     逗号/分号/空白分隔的接收人
     * @return 消息服务接收人列表
     */
    private List<Map<String, Object>> recipientsOf(String channel, String raw) {
        if (!StringUtils.hasText(raw)) {
            return List.of();
        }
        boolean emailChannel = EMAIL_CODE.equals(channel);
        List<Map<String, Object>> recipients = new ArrayList<>();
        for (String part : RECIPIENT_SPLIT.split(raw.trim())) {
            if (!StringUtils.hasText(part)) {
                continue;
            }
            if (emailChannel) {
                if (part.contains("@")) {
                    recipients.add(Map.of("email", part));
                } else {
                    log.warn("[ERP] 邮件渠道接收人不是邮箱，已跳过: {}", part);
                }
                continue;
            }
            try {
                recipients.add(Map.of("userId", Long.parseLong(part)));
            } catch (NumberFormatException exception) {
                log.warn("[ERP] 站内/消息渠道接收人不是用户 ID，已跳过: {}", part);
            }
        }
        return recipients;
    }

    /**
     * 构造模板变量。
     *
     * @param schedule 计划
     * @param report   报表定义
     * @param runTime  执行时间
     * @return 模板变量
     */
    private Map<String, Object> payloadOf(ReportSchedule schedule, ReportDefinition report, LocalDateTime runTime) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("scheduleNo", schedule.getScheduleNo());
        payload.put("scheduleName", schedule.getScheduleName());
        payload.put("reportNo", report.getReportNo());
        payload.put("reportName", report.getReportName());
        payload.put("runTime", runTime.format(RUN_TIME_FORMAT));
        return payload;
    }

    /**
     * 取生效租户：后台调度线程无租户上下文时回落平台默认租户。
     *
     * @return 租户 ID
     */
    private long currentTenantId() {
        Long tenantId = TenantContext.get();
        return tenantId == null ? TenantContext.DEFAULT_TENANT_ID : tenantId;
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
