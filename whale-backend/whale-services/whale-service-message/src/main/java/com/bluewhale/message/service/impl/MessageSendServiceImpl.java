package com.bluewhale.message.service.impl;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.bluewhale.common.context.RequestContext;
import com.bluewhale.common.context.RequestContextHolder;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.core.i18n.LocaleSupport;
import com.bluewhale.common.i18n.ResultMessages;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.message.channel.ChannelGuard;
import com.bluewhale.message.channel.ChannelMessage;
import com.bluewhale.message.channel.ChannelResult;
import com.bluewhale.message.channel.MessageChannelSender;
import com.bluewhale.message.config.MessageChannelProperties;
import com.bluewhale.message.config.MessageSendProperties;
import com.bluewhale.message.converter.MessageConverter;
import com.bluewhale.message.dispatch.MessageDispatchExecutor;
import com.bluewhale.message.dto.MessageRecipient;
import com.bluewhale.message.dto.SendMessageRequest;
import com.bluewhale.message.po.MessageDeliveryPo;
import com.bluewhale.message.po.MessageRecordPo;
import com.bluewhale.message.po.MessageTemplatePo;
import com.bluewhale.message.enums.DeliveryStatus;
import com.bluewhale.message.enums.MessageChannel;
import com.bluewhale.message.enums.MessagePriority;
import com.bluewhale.message.enums.MessageStatus;
import com.bluewhale.message.mapper.MessageDeliveryMapper;
import com.bluewhale.message.mapper.MessageRecordMapper;
import com.bluewhale.message.service.MessageSendService;
import com.bluewhale.message.support.CallbackUrlGuard;
import com.bluewhale.message.support.MessageMetrics;
import com.bluewhale.message.support.MessageLocaleResolver;
import com.bluewhale.message.support.MessageRecipientResolver;
import com.bluewhale.message.support.MessageStatusAggregator;
import com.bluewhale.message.support.MessageTemplateLookup;
import com.bluewhale.message.support.TemplateRenderer;
import com.bluewhale.message.vo.MessageDeliveryVO;
import com.bluewhale.message.vo.SendMessageResult;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * 消息发送服务实现。
 *
 * <p>发送流程刻意不包在跨出站长事务中：先落消息记录，再逐渠道调用并写投递记录，
 * 最后按投递结果回写消息状态。任一渠道失败只影响该条投递，不阻断其它渠道。</p>
 *
 * <p>异步投递是 at-least-once：后台线程先以条件更新抢占 {@code PENDING → DISPATCHING}，
 * 完成后回写聚合状态；进程崩溃留下的 {@code PENDING/DISPATCHING} 由补偿任务重新投递，
 * 因此渠道侧可能出现重复消息，业务方需按幂等键或消息ID去重。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
public class MessageSendServiceImpl implements MessageSendService {

    /** 渠道侧消息标识最大长度（列宽 128） */
    private static final int PROVIDER_MESSAGE_ID_MAX_LENGTH = 128;

    private final MessageRecordMapper recordMapper;

    private final MessageDeliveryMapper deliveryMapper;


    private final ObjectMapper objectMapper;

    private final MessageChannelProperties properties;

    private final List<MessageChannelSender> senders;

    private final ChannelGuard channelGuard;

    private final MessageMetrics metrics;

    private final MessageSendProperties sendProperties;

    private final MessageDispatchExecutor dispatchExecutor;

    private final MessageRecipientResolver recipientResolver;

    /** 模板召回（按租户与语言两级回落） */
    private final MessageTemplateLookup templateLookup;

    private final MessageLocaleResolver localeResolver;

    /** 渠道适配器缓存：Bean 生命周期内注册表不变，首次使用时构建一次 */
    private volatile Map<MessageChannel, MessageChannelSender> senderCache;

    /**
     * 构造发送服务。
     *
     * @param recordMapper    消息记录 Mapper
     * @param deliveryMapper  投递记录 Mapper
     * @param templateLookup  模板召回（按租户与语言回落）
     * @param objectMapper    JSON 映射器
     * @param properties      渠道配置
     * @param senders         渠道适配器
     * @param channelGuard    渠道保护（限流/熔断）
     * @param metrics         指标
     * @param sendProperties  投递配置
     * @param dispatchExecutor 异步投递调度器（按优先级出队）
     * @param recipientResolver 接收人解析（含接收人组展开）
     * @param localeResolver    接收者语言解析（请求显式 &gt; 用户配置 &gt; 默认）
     */
    public MessageSendServiceImpl(MessageRecordMapper recordMapper,
                                  MessageDeliveryMapper deliveryMapper,
                                  MessageTemplateLookup templateLookup,
                                  ObjectMapper objectMapper,
                                  MessageChannelProperties properties,
                                  List<MessageChannelSender> senders,
                                  ChannelGuard channelGuard,
                                  MessageMetrics metrics,
                                  MessageSendProperties sendProperties,
                                  MessageDispatchExecutor dispatchExecutor,
                                  MessageRecipientResolver recipientResolver,
                                  MessageLocaleResolver localeResolver) {
        this.recordMapper = recordMapper;
        this.deliveryMapper = deliveryMapper;
        this.objectMapper = objectMapper;
        this.properties = properties;
        this.senders = senders;
        this.channelGuard = channelGuard;
        this.metrics = metrics;
        this.sendProperties = sendProperties;
        this.dispatchExecutor = dispatchExecutor;
        this.recipientResolver = recipientResolver;
        this.templateLookup = templateLookup;
        this.localeResolver = localeResolver;
    }

    @Override
    public SendMessageResult send(SendMessageRequest request) {
        Long tenantId = request.getTenantId() == null ? TenantContext.get() : request.getTenantId();
        if (tenantId == null || tenantId <= 0L) {
            throw new BizException(ErrorCode.PARAM_ERROR, "message.send.tenant-required", "缺少租户ID");
        }
        Long previous = TenantContext.get();
        TenantContext.set(tenantId);
        try {
            if (StringUtils.hasText(request.getIdempotencyKey())) {
                MessageRecordPo existing = selectByIdempotencyKey(request.getIdempotencyKey());
                if (existing != null) {
                    return buildResult(existing, true);
                }
            }
            List<MessageRecipient> recipients = recipientResolver.resolve(request, tenantId);
            // 语言必须先于模板解析：记录层语言决定标题/正文按哪种语言落库，
            // 而模板本身也按「编码 + 语言」取（缺译文回落 zh-CN）
            String explicitLocale = localeResolver.explicitLocale(request.getLocale());
            localeResolver.fill(recipients, explicitLocale, tenantId);
            String recordLocale = localeResolver.recordLocale(explicitLocale, recipients);
            MessageTemplatePo template = templateLookup.require(request.getTemplateCode(), recordLocale);
            MessageRecordPo record = buildRecord(request, template, recipients, recordLocale);
            try {
                recordMapper.insert(record);
            } catch (DuplicateKeyException e) {
                MessageRecordPo existing = selectByIdempotencyKey(request.getIdempotencyKey());
                if (existing != null) {
                    log.info("消息幂等命中（并发）: messageId={}, key={}",
                            existing.getId(), request.getIdempotencyKey());
                    return buildResult(existing, true);
                }
                throw e;
            }
            if (isAsync(request)) {
                dispatchAsync(record.getId(), tenantId, record.getTraceId(),
                        MessagePriority.of(record.getPriority()));
                return buildResult(record, false, List.of());
            }
            List<MessageDeliveryPo> deliveries = dispatch(record, request, recipients);
            record.setStatus(aggregateStatus(deliveries).name());
            recordMapper.updateById(record);
            return buildResult(record, false, deliveries);
        } finally {
            TenantContext.set(previous);
        }
    }

    @Override
    public SendMessageResult retry(Long messageId) {
        MessageRecordPo record = messageId == null ? null : recordMapper.selectById(messageId);
        if (record == null) {
            throw new BizException(ErrorCode.NOT_FOUND, "message.record.not-found",
                    "消息不存在: " + messageId, messageId);
        }
        if (properties.isMock()) {
            throw new BizException(ErrorCode.PARAM_ERROR, "message.send.retry-in-mock-forbidden",
                    "mock 模式下不允许重试：不会产生真实投递");
        }
        List<MessageDeliveryPo> failed = selectDeliveries(record.getId()).stream()
                .filter(delivery -> DeliveryStatus.FAILED.name().equals(delivery.getStatus()))
                .toList();
        if (failed.isEmpty()) {
            throw new BizException(ErrorCode.PARAM_ERROR, "message.send.no-retryable-delivery", "没有可重试的失败投递");
        }
        Map<MessageChannel, MessageChannelSender> senderMap = senderMap();
        Map<String, Object> payload = parsePayload(record.getPayloadJson());
        Map<String, Rendered> renderedCache = new HashMap<>();
        Map<String, MessageTemplatePo> templateCache = new HashMap<>();
        for (MessageDeliveryPo delivery : failed) {
            MessageChannel channel = MessageChannel.parse(delivery.getChannel());
            if (channel == null) {
                updateDelivery(delivery, ChannelResult.failed(ResultMessages.text(
                        "result.message.send.unknown-channel", "无法识别的消息渠道: {0}", delivery.getChannel())));
                continue;
            }
            MessageChannelSender sender = senderMap.get(channel);
            if (sender == null) {
                updateDelivery(delivery, ChannelResult.failed(ResultMessages.text(
                        "result.message.send.channel-unimplemented", "渠道未实现: {0}", channel.name())));
                continue;
            }
            MessageRecipient recipient = rebuildRecipient(channel, delivery.getRecipient());
            if (!recipientUsable(channel, recipient)) {
                updateDelivery(delivery, ChannelResult.failed(ResultMessages.text(
                        "result.message.send.recipient-unparsable", "接收标识不可解析: {0}", delivery.getRecipient())));
                continue;
            }
            // 重试沿用该条投递首次使用的语言（历史行没有语言时按默认语言重渲染并回填）
            String locale = deliveryLocale(delivery);
            delivery.setLocale(locale);
            Rendered rendered = renderFor(record, locale, payload, renderedCache, templateCache);
            updateDelivery(delivery, sendGuarded(sender, record, payload, rendered, channel, recipient));
        }
        List<MessageDeliveryPo> deliveries = selectDeliveries(record.getId());
        record.setStatus(aggregateStatus(deliveries).name());
        recordMapper.updateById(record);
        log.info("消息重试完成: messageId={}, retried={}, status={}",
                record.getId(), failed.size(), record.getStatus());
        return buildResult(record, false, deliveries);
    }

    @Override
    public void dispatchAsync(Long messageId, Long tenantId, String traceId, MessagePriority priority) {
        dispatchExecutor.submit(priority, () -> dispatchInBackground(messageId, tenantId, traceId));
    }

    /**
     * 后台投递一条消息：回填租户与链路上下文后执行同步投递流程。
     *
     * <p>先以条件更新抢占 {@code PENDING → DISPATCHING}，抢占失败说明消息已被
     * 其它线程或补偿任务处理，直接跳过；异常时释放回 {@code PENDING}，由补偿任务重试。</p>
     *
     * @param messageId 消息ID
     * @param tenantId  租户ID
     * @param traceId   链路追踪ID（可为 {@code null}）
     */
    private void dispatchInBackground(Long messageId, Long tenantId, String traceId) {
        Long previousTenant = TenantContext.get();
        RequestContext previousContext = RequestContextHolder.get();
        TenantContext.set(tenantId);
        RequestContextHolder.set(new RequestContext(null, null, tenantId, traceId));
        try {
            MessageRecordPo record = recordMapper.selectById(messageId);
            if (record == null) {
                log.warn("异步投递跳过：消息不存在: messageId={}", messageId);
                return;
            }
            if (!claimDispatch(messageId)) {
                log.info("异步投递跳过：消息已被其它线程抢占: messageId={}", messageId);
                return;
            }
            record.setStatus(MessageStatus.DISPATCHING.name());
            SendMessageRequest derived = rebuildRequest(record);
            if (derived.getRecipients().isEmpty()) {
                log.warn("异步投递跳过：接收人无法重建: messageId={}", messageId);
                releaseToPending(messageId);
                return;
            }
            try {
                List<MessageDeliveryPo> deliveries = dispatch(record, derived, derived.getRecipients());
                record.setStatus(aggregateStatus(deliveries).name());
                recordMapper.updateById(record);
                log.info("异步投递完成: messageId={}, status={}", messageId, record.getStatus());
            } catch (RuntimeException e) {
                releaseToPending(messageId);
                log.error("异步投递失败，已释放为待投递: messageId={}, reason={}",
                        messageId, e.getMessage(), e);
            }
        } finally {
            RequestContextHolder.set(previousContext);
            TenantContext.set(previousTenant);
        }
    }

    /**
     * 抢占有待投递的消息：多线程/多实例只有一个能把状态从 {@code PENDING} 推进。
     *
     * @param messageId 消息ID
     * @return 抢占成功返回 {@code true}
     */
    private boolean claimDispatch(Long messageId) {
        LambdaUpdateWrapper<MessageRecordPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.eq(MessageRecordPo::getId, messageId)
                .eq(MessageRecordPo::getStatus, MessageStatus.PENDING.name())
                .set(MessageRecordPo::getStatus, MessageStatus.DISPATCHING.name())
                .set(MessageRecordPo::getUpdateTime, LocalDateTime.now());
        return recordMapper.update(null, wrapper) == 1;
    }

    /**
     * 把抢占中的消息释放回待投递，交给补偿任务重试。
     *
     * @param messageId 消息ID
     */
    private void releaseToPending(Long messageId) {
        LambdaUpdateWrapper<MessageRecordPo> wrapper = new LambdaUpdateWrapper<>();
        wrapper.eq(MessageRecordPo::getId, messageId)
                .eq(MessageRecordPo::getStatus, MessageStatus.DISPATCHING.name())
                .set(MessageRecordPo::getStatus, MessageStatus.PENDING.name())
                .set(MessageRecordPo::getUpdateTime, LocalDateTime.now());
        recordMapper.update(null, wrapper);
    }

    /**
     * 判断当前请求是否走异步投递。
     *
     * @param request 发送请求
     * @return 异步时返回 {@code true}
     */
    private boolean isAsync(SendMessageRequest request) {
        return Boolean.TRUE.equals(request.getAsync()) || sendProperties.isEnabled();
    }

    /**
     * 从落库记录重建投递所需的最小请求对象。
     *
     * @param record 消息记录
     * @return 仅含渠道、接收人与模板变量的请求
     */
    private SendMessageRequest rebuildRequest(MessageRecordPo record) {
        SendMessageRequest request = new SendMessageRequest();
        request.setTenantId(TenantContext.get());
        request.setChannels(splitChannels(record.getChannels()));
        request.setRecipients(parseRecipients(record.getRecipientsJson()));
        request.setPayload(parsePayload(record.getPayloadJson()));
        // 模板编码与接收人语言都要回到请求里：异步投递按语言重渲染，不能只发记录层的单一文案
        request.setTemplateCode(record.getTemplateCode());
        return request;
    }

    /**
     * 拆分落库的渠道串。
     *
     * @param channels 逗号分隔的渠道
     * @return 渠道列表
     */
    private static List<String> splitChannels(String channels) {
        if (!StringUtils.hasText(channels)) {
            return List.of();
        }
        return Arrays.stream(channels.split(","))
                .map(String::trim)
                .filter(StringUtils::hasText)
                .toList();
    }

    /**
     * 解析落库的接收人列表。
     *
     * @param recipientsJson 接收人 JSON
     * @return 接收人列表；缺失或解析失败时为空列表
     */
    private List<MessageRecipient> parseRecipients(String recipientsJson) {
        if (!StringUtils.hasText(recipientsJson)) {
            return List.of();
        }
        try {
            return objectMapper.readValue(recipientsJson, new TypeReference<List<MessageRecipient>>() {
            });
        } catch (JsonProcessingException e) {
            log.warn("消息接收人解析失败: reason={}", e.getMessage());
            return List.of();
        }
    }

    /**
     * 按幂等键查询既有消息。
     *
     * <p>租户隔离由 MyBatis-Plus 租户插件追加 {@code tenant_id = ?}（调用方已先设置
     * {@link com.bluewhale.common.tenant.TenantContext}，且 {@code msg_record} 不在插件的忽略清单内），
     * 唯一索引 {@code uk_tenant_idempotency (tenant_id, idempotency_key)} 与查询口径一致。</p>
     *
     * @param idempotencyKey 幂等键
     * @return 既有消息；不存在时为 {@code null}
     */
    private MessageRecordPo selectByIdempotencyKey(String idempotencyKey) {
        LambdaQueryWrapper<MessageRecordPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(MessageRecordPo::getIdempotencyKey, idempotencyKey);
        return recordMapper.selectOne(wrapper);
    }


    /**
     * 构造消息记录。
     *
     * @param request    发送请求
     * @param template   模板（可为 {@code null}）
     * @param recipients 解析后的接收人（已展开接收人组）
     * @param recordLocale 记录层展示语言
     * @return 消息记录
     */
    private MessageRecordPo buildRecord(SendMessageRequest request, MessageTemplatePo template,
                                        List<MessageRecipient> recipients, String recordLocale) {
        MessageRecordPo record = new MessageRecordPo();
        record.setBizType(request.getBizType());
        record.setBizId(request.getBizId());
        record.setTemplateCode(request.getTemplateCode());
        record.setIdempotencyKey(request.getIdempotencyKey());
        String title = resolveTitle(request, template);
        String content = resolveContent(request, template);
        // 模板渲染结果也可能为空，落库前拦截，避免投递空消息
        if (!StringUtils.hasText(title) && !StringUtils.hasText(content)) {
            throw new BizException(ErrorCode.PARAM_ERROR, "message.send.content-required", "消息标题与正文不能同时为空");
        }
        record.setTitle(title);
        record.setContent(content);
        record.setLocale(recordLocale);
        record.setPayloadJson(toJson(request.getPayload()));
        record.setRecipientsJson(toJson(recipients));
        record.setChannels(normalizeChannels(request.getChannels()));
        record.setStatus(MessageStatus.PENDING.name());
        record.setPriority(MessagePriority.of(request.getPriority()).getCode());
        CallbackUrlGuard.assertAllowed(request.getCallbackUrl());
        record.setCallbackUrl(request.getCallbackUrl());
        record.setExpireAt(request.getExpireAt());
        record.setTraceId(RequestContextHolder.getTraceId());
        return record;
    }

    /**
     * 解析标题：请求显式标题优先，其次模板标题。
     *
     * @param request  发送请求
     * @param template 模板
     * @return 标题
     */
    private static String resolveTitle(SendMessageRequest request, MessageTemplatePo template) {
        if (StringUtils.hasText(request.getTitle())) {
            return request.getTitle();
        }
        if (template != null) {
            return TemplateRenderer.render(template.getTitleTemplate(), request.getPayload());
        }
        return "";
    }

    /**
     * 解析正文：请求显式正文优先，其次模板正文。
     *
     * @param request  发送请求
     * @param template 模板
     * @return 正文
     */
    private static String resolveContent(SendMessageRequest request, MessageTemplatePo template) {
        if (StringUtils.hasText(request.getContent())) {
            return request.getContent();
        }
        if (template != null) {
            return TemplateRenderer.render(template.getContentTemplate(), request.getPayload());
        }
        return "";
    }

    /**
     * 序列化消息字段。
     *
     * @param value 待序列化对象
     * @return JSON；空值返回 {@code "{}"}
     */
    private String toJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value == null ? Map.of() : value);
        } catch (JsonProcessingException e) {
            log.warn("消息字段序列化失败: reason={}", e.getMessage());
            return "{}";
        }
    }

    /**
     * 规范化渠道列表：大写、去重、忽略非法值。
     *
     * @param channels 原始渠道
     * @return 逗号分隔的渠道
     */
    private static String normalizeChannels(List<String> channels) {
        Set<String> normalized = new LinkedHashSet<>();
        if (channels != null) {
            for (String raw : channels) {
                MessageChannel channel = MessageChannel.parse(raw);
                if (channel == null) {
                    log.warn("忽略无法识别的消息渠道: raw={}", raw);
                    continue;
                }
                normalized.add(channel.name());
            }
        }
        if (normalized.isEmpty()) {
            throw new BizException(ErrorCode.PARAM_ERROR, "message.send.channel-unrecognized", "没有可识别的消息渠道");
        }
        return String.join(",", normalized);
    }

    /**
     * 按语言分组后逐渠道、逐接收人投递并落投递记录。
     *
     * <p>发送顺序：语言 → 渠道 → 接收人。同一语言的接收人共用一次模板召回与渲染，
     * 多语言消息因此只按语言种类数付出渲染成本，而不是按接收人数量。</p>
     *
     * @param record     消息记录
     * @param request    发送请求
     * @param recipients 解析后的接收人
     * @return 投递记录
     */
    private List<MessageDeliveryPo> dispatch(MessageRecordPo record, SendMessageRequest request,
                                             List<MessageRecipient> recipients) {
        Map<MessageChannel, MessageChannelSender> senderMap = senderMap();
        // 接收人去重：同一 (userId, email, phone) 只投递一次，与投递唯一索引
        // uk_message_channel_recipient 对齐，避免重复接收人撞键
        List<MessageRecipient> distinctRecipients = dedupeRecipients(recipients);
        Set<MessageChannel> channels = new LinkedHashSet<>();
        for (String raw : request.getChannels()) {
            MessageChannel channel = MessageChannel.parse(raw);
            if (channel == null) {
                log.warn("忽略无法识别的消息渠道: messageId={}, raw={}", record.getId(), raw);
                continue;
            }
            channels.add(channel);
        }
        Map<String, Object> payload = request.getPayload();
        Map<String, Rendered> renderedCache = new HashMap<>();
        Map<String, MessageTemplatePo> templateCache = new HashMap<>();
        List<MessageDeliveryPo> deliveries = new ArrayList<>();
        for (Map.Entry<String, List<MessageRecipient>> group
                : localeResolver.groupByLocale(distinctRecipients).entrySet()) {
            Rendered rendered = renderFor(record, group.getKey(), payload, renderedCache, templateCache);
            for (MessageChannel channel : channels) {
                MessageChannelSender sender = senderMap.get(channel);
                for (MessageRecipient recipient : group.getValue()) {
                    ChannelResult result;
                    if (sender == null) {
                        result = ChannelResult.skipped(ResultMessages.text(
                                "result.message.send.channel-unimplemented", "渠道未实现: {0}", channel.name()));
                    } else {
                        result = sendGuarded(sender, record, payload, rendered, channel, recipient);
                    }
                    deliveries.add(insertDelivery(record, channel, recipient, group.getKey(), result));
                }
            }
        }
        return deliveries;
    }

    /**
     * 一次投递使用的标题与正文。
     *
     * @param title   标题
     * @param content 正文
     */
    private record Rendered(String title, String content) {
    }

    /**
     * 取指定语言的渲染结果（按语言缓存，同一语言只渲染一次）。
     *
     * @param record        消息记录
     * @param locale        目标语言
     * @param payload       模板变量
     * @param renderedCache 语言到渲染结果的缓存
     * @param templateCache 语言到模板的缓存
     * @return 渲染结果
     */
    private Rendered renderFor(MessageRecordPo record, String locale, Map<String, Object> payload,
                               Map<String, Rendered> renderedCache,
                               Map<String, MessageTemplatePo> templateCache) {
        Rendered cached = renderedCache.get(locale);
        if (cached != null) {
            return cached;
        }
        Rendered rendered = render(record, locale, payload, templateCache);
        renderedCache.put(locale, rendered);
        return rendered;
    }

    /**
     * 渲染指定语言的标题与正文。
     *
     * <p>三条护栏：</p>
     * <ul>
     *   <li>记录层已按该语言渲染过 → 直接复用，避免二次渲染漂移；</li>
     *   <li>没有模板编码 / 目标语言缺译文 / 模板已被删 → 复用记录层文案；</li>
     *   <li>记录层字段与「记录语言模板」的渲染结果不相等 → 该字段来自请求显式文案
     *       （如 OA 审批通知自带标题），任何语言都沿用，避免被模板标题顶掉。</li>
     * </ul>
     *
     * @param record        消息记录
     * @param locale        目标语言
     * @param payload       模板变量
     * @param templateCache 语言到模板的缓存
     * @return 渲染结果
     */
    private Rendered render(MessageRecordPo record, String locale, Map<String, Object> payload,
                            Map<String, MessageTemplatePo> templateCache) {
        Rendered base = new Rendered(record.getTitle(), record.getContent());
        String recordLocale = StringUtils.hasText(record.getLocale())
                ? record.getLocale() : LocaleSupport.DEFAULT_LANGUAGE;
        if (locale.equals(recordLocale) || !StringUtils.hasText(record.getTemplateCode())) {
            return base;
        }
        MessageTemplatePo template = templateOf(record.getTemplateCode(), locale, templateCache);
        if (template == null) {
            return base;
        }
        MessageTemplatePo recordTemplate = templateOf(record.getTemplateCode(), recordLocale, templateCache);
        String title = renderedFromTemplate(record.getTitle(), recordTemplate, payload, true)
                ? TemplateRenderer.render(template.getTitleTemplate(), payload) : record.getTitle();
        String content = renderedFromTemplate(record.getContent(), recordTemplate, payload, false)
                ? TemplateRenderer.render(template.getContentTemplate(), payload) : record.getContent();
        return new Rendered(title, content);
    }

    /**
     * 取模板（按语言缓存，含四种回落组合）。
     *
     * @param templateCode  模板编码
     * @param locale        目标语言
     * @param templateCache 语言到模板的缓存
     * @return 模板；不存在时为 {@code null}
     */
    private MessageTemplatePo templateOf(String templateCode, String locale,
                                         Map<String, MessageTemplatePo> templateCache) {
        if (templateCache.containsKey(locale)) {
            return templateCache.get(locale);
        }
        MessageTemplatePo template = templateLookup.find(templateCode, locale);
        templateCache.put(locale, template);
        return template;
    }

    /**
     * 判断记录层字段是否由模板渲染而来。
     *
     * @param value          记录层字段值
     * @param recordTemplate 记录层语言对应的模板（可为 {@code null}）
     * @param payload        模板变量
     * @param title          是否判断标题（{@code false} 判断正文）
     * @return 由模板渲染时返回 {@code true}
     */
    private static boolean renderedFromTemplate(String value, MessageTemplatePo recordTemplate,
                                                Map<String, Object> payload, boolean title) {
        if (recordTemplate == null || value == null) {
            return false;
        }
        String text = title ? recordTemplate.getTitleTemplate() : recordTemplate.getContentTemplate();
        if (!StringUtils.hasText(text)) {
            return false;
        }
        return Objects.equals(value, TemplateRenderer.render(text, payload));
    }

    /**
     * 接收人去重：按 (userId, email, phone) 组合键去重，保持原有顺序。
     *
     * @param recipients 原始接收人列表
     * @return 去重后的接收人列表
     */
    private static List<MessageRecipient> dedupeRecipients(List<MessageRecipient> recipients) {
        if (recipients == null || recipients.size() <= 1) {
            return recipients;
        }
        Set<String> seen = new LinkedHashSet<>();
        return recipients.stream()
                .filter(recipient -> seen.add(recipientKey(recipient)))
                .toList();
    }

    /**
     * 构造接收人去重键。
     *
     * @param recipient 接收人
     * @return 组合键
     */
    private static String recipientKey(MessageRecipient recipient) {
        if (recipient == null) {
            return "-";
        }
        return recipient.getUserId() + "|" + recipient.getEmail() + "|" + recipient.getPhone();
    }

    /**
     * 收集已注册的渠道适配器（同渠道重复注册时保留第一个）。
     *
     * <p>Bean 生命周期内注册表不变，首次调用后缓存；懒初始化而非 {@code @PostConstruct}，
     * 保证非容器构造（如单元测试）同样可用。</p>
     *
     * @return 渠道到适配器的映射
     */
    private Map<MessageChannel, MessageChannelSender> senderMap() {
        Map<MessageChannel, MessageChannelSender> cache = senderCache;
        if (cache == null) {
            cache = senders.stream()
                    .collect(Collectors.toMap(MessageChannelSender::channel, sender -> sender,
                            (first, second) -> first));
            senderCache = cache;
        }
        return cache;
    }

    /**
     * 调用渠道适配器并隔离异常。
     *
     * @param sender    渠道适配器
     * @param record    消息记录
     * @param payload   模板变量
     * @param rendered  本次投递使用的标题与正文
     * @param channel   渠道
     * @param recipient 接收人
     * @return 发送结果
     */
    private ChannelResult safeSend(MessageChannelSender sender, MessageRecordPo record,
                                   Map<String, Object> payload, Rendered rendered,
                                   MessageChannel channel, MessageRecipient recipient) {
        try {
            return sender.send(ChannelMessage.builder()
                    .messageId(record.getId())
                    .tenantId(TenantContext.get())
                    .bizType(record.getBizType())
                    .bizId(record.getBizId())
                    .title(rendered.title())
                    .content(rendered.content())
                    .payload(payload)
                    .recipient(recipient)
                    .build());
        } catch (Exception e) {
            log.error("消息渠道调用异常: messageId={}, channel={}, reason={}",
                    record.getId(), channel, e.getMessage(), e);
            return ChannelResult.failed(
                    ResultMessages.text("result.message.send.invoke-failed", "渠道调用异常: {0}", e.getMessage()));
        }
    }

    /**
     * 经渠道保护（限流/熔断）后调用适配器。
     *
     * <p>被拦截时记 {@code SKIPPED} 并说明原因，业务方按幂等键重试即可补发；
     * 真实调用结果回写熔断计数。</p>
     *
     * @param sender    渠道适配器
     * @param record    消息记录
     * @param payload   模板变量
     * @param rendered  本次投递使用的标题与正文
     * @param channel   渠道
     * @param recipient 接收人
     * @return 发送结果
     */
    private ChannelResult sendGuarded(MessageChannelSender sender, MessageRecordPo record,
                                      Map<String, Object> payload, Rendered rendered,
                                      MessageChannel channel, MessageRecipient recipient) {
        if (isExpired(record)) {
            log.info("消息已过期，跳过投递: messageId={}, channel={}, expireAt={}",
                    record.getId(), channel, record.getExpireAt());
            metrics.recordSend(channel, DeliveryStatus.EXPIRED, 0L);
            return ChannelResult.expired(
                    ResultMessages.text("result.message.send.expired", "消息已过期: {0}", record.getExpireAt()));
        }
        MessageChannelProperties.Guard guard = guardOf(channel);
        ChannelGuard.Decision decision = channelGuard.acquire(channel, guard);
        if (!decision.allowed()) {
            log.warn("消息渠道受保护，跳过投递: messageId={}, channel={}, reason={}",
                    record.getId(), channel, decision.reason());
            metrics.recordSend(channel, DeliveryStatus.SKIPPED, 0L);
            return ChannelResult.skipped(decision.reason());
        }
        long startNanos = System.nanoTime();
        ChannelResult result = safeSend(sender, record, payload, rendered, channel, recipient);
        channelGuard.record(channel, guard, result.getStatus());
        metrics.recordSend(channel, result.getStatus(), System.nanoTime() - startNanos);
        return result;
    }

    /**
     * 判断消息是否已过投递时限。
     *
     * @param record 消息记录
     * @return 已过期返回 {@code true}
     */
    private static boolean isExpired(MessageRecordPo record) {
        return record.getExpireAt() != null && LocalDateTime.now().isAfter(record.getExpireAt());
    }

    /**
     * 取渠道的限流/熔断配置；站内信为本地落库，无需保护。
     *
     * @param channel 渠道
     * @return 保护配置；无需保护时为 {@code null}
     */
    private MessageChannelProperties.Guard guardOf(MessageChannel channel) {
        return switch (channel) {
            case EMAIL -> properties.getEmail().getGuard();
            case SMS -> properties.getSms().getGuard();
            case IM -> properties.getIm().getGuard();
            case INAPP -> null;
        };
    }

    /**
     * 落投递记录。
     *
     * @param record    消息记录
     * @param channel   渠道
     * @param recipient 接收人
     * @param locale    本次投递使用的语言
     * @param result    发送结果
     * @return 投递记录
     */
    private MessageDeliveryPo insertDelivery(MessageRecordPo record, MessageChannel channel,
                                             MessageRecipient recipient, String locale,
                                             ChannelResult result) {
        MessageDeliveryPo delivery = new MessageDeliveryPo();
        delivery.setMessageId(record.getId());
        delivery.setChannel(channel.name());
        delivery.setRecipient(resolveRecipient(channel, recipient));
        delivery.setLocale(locale);
        delivery.setStatus(result.getStatus().name());
        delivery.setProviderMessageId(truncate(result.getProviderMessageId(), PROVIDER_MESSAGE_ID_MAX_LENGTH));
        delivery.setErrorMessage(truncate(result.getErrorMessage(), 512));
        delivery.setAttempts(1);
        delivery.setSentAt(LocalDateTime.now());
        try {
            deliveryMapper.insert(delivery);
            return delivery;
        } catch (DuplicateKeyException e) {
            // 补偿重跑时同一 (消息, 渠道, 接收人) 已存在：复用既有记录，避免整条消息投递中断
            log.info("投递记录已存在，复用既有结果: messageId={}, channel={}, recipient={}",
                    record.getId(), channel, delivery.getRecipient());
            MessageDeliveryPo existing = selectDelivery(record.getId(), channel, delivery.getRecipient());
            return existing == null ? delivery : existing;
        }
    }

    /**
     * 按消息、渠道、接收人查询既有投递记录。
     *
     * @param messageId 消息ID
     * @param channel   渠道
     * @param recipient 接收标识
     * @return 投递记录；不存在时为 {@code null}
     */
    private MessageDeliveryPo selectDelivery(Long messageId, MessageChannel channel, String recipient) {
        LambdaQueryWrapper<MessageDeliveryPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(MessageDeliveryPo::getMessageId, messageId)
                .eq(MessageDeliveryPo::getChannel, channel.name())
                .eq(MessageDeliveryPo::getRecipient, recipient);
        return deliveryMapper.selectOne(wrapper);
    }

    /**
     * 解析投递接收标识：按渠道取用户ID/邮箱/手机号。
     *
     * @param channel   渠道
     * @param recipient 接收人
     * @return 接收标识
     */
    private static String resolveRecipient(MessageChannel channel, MessageRecipient recipient) {
        if (recipient == null) {
            return "-";
        }
        return switch (channel) {
            case INAPP, IM -> recipient.getUserId() == null ? "-" : recipient.getUserId().toString();
            case EMAIL -> StringUtils.hasText(recipient.getEmail()) ? recipient.getEmail() : "-";
            case SMS -> StringUtils.hasText(recipient.getPhone()) ? recipient.getPhone() : "-";
        };
    }

    /**
     * 聚合消息状态。
     *
     * @param deliveries 投递记录
     * @return 消息状态
     */
    private static MessageStatus aggregateStatus(List<MessageDeliveryPo> deliveries) {
        return MessageStatusAggregator.aggregate(deliveries);
    }

    /**
     * 构造发送结果。
     *
     * @param record 消息记录
     * @param duplicate 是否幂等命中
     * @return 发送结果
     */
    private SendMessageResult buildResult(MessageRecordPo record, boolean duplicate) {
        return buildResult(record, duplicate, selectDeliveries(record.getId()));
    }

    /**
     * 查询一条消息的全部投递记录。
     *
     * @param messageId 消息ID
     * @return 按投递记录ID升序的投递记录
     */
    private List<MessageDeliveryPo> selectDeliveries(Long messageId) {
        LambdaQueryWrapper<MessageDeliveryPo> wrapper = new LambdaQueryWrapper<>();
        wrapper.eq(MessageDeliveryPo::getMessageId, messageId)
                .orderByAsc(MessageDeliveryPo::getId);
        return deliveryMapper.selectList(wrapper);
    }

    /**
     * 解析消息变量 JSON。
     *
     * @param payloadJson 变量 JSON
     * @return 变量映射；解析失败时返回空映射
     */
    private Map<String, Object> parsePayload(String payloadJson) {
        if (!StringUtils.hasText(payloadJson)) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(payloadJson, new TypeReference<>() {
            });
        } catch (JsonProcessingException e) {
            log.warn("消息变量解析失败: reason={}", e.getMessage());
            return Map.of();
        }
    }

    /**
     * 从投递记录中的接收标识重建接收人。
     *
     * @param channel   渠道
     * @param recipient 接收标识
     * @return 接收人
     */
    private static MessageRecipient rebuildRecipient(MessageChannel channel, String recipient) {
        MessageRecipient result = new MessageRecipient();
        if (!StringUtils.hasText(recipient) || "-".equals(recipient)) {
            return result;
        }
        switch (channel) {
            case INAPP, IM -> {
                try {
                    result.setUserId(Long.valueOf(recipient));
                } catch (NumberFormatException e) {
                    result.setUserId(null);
                }
            }
            case EMAIL -> result.setEmail(recipient);
            case SMS -> result.setPhone(recipient);
        }
        return result;
    }

    /**
     * 取投递记录使用的语言；历史行（语言列上线前落库）没有语言，按默认语言处理。
     *
     * @param delivery 投递记录
     * @return 归一化语言
     */
    private static String deliveryLocale(MessageDeliveryPo delivery) {
        String normalized = LocaleSupport.normalize(delivery.getLocale());
        return normalized == null ? LocaleSupport.DEFAULT_LANGUAGE : normalized;
    }

    /**
     * 判断接收人是否具备当前渠道所需的信息。
     *
     * @param channel   渠道
     * @param recipient 接收人
     * @return 可用于投递时返回 {@code true}
     */
    private static boolean recipientUsable(MessageChannel channel, MessageRecipient recipient) {
        return switch (channel) {
            case INAPP, IM -> recipient.getUserId() != null;
            case EMAIL -> StringUtils.hasText(recipient.getEmail());
            case SMS -> StringUtils.hasText(recipient.getPhone());
        };
    }

    /**
     * 用重试结果回写原投递记录。
     *
     * @param delivery 投递记录
     * @param result   重试结果
     */
    private void updateDelivery(MessageDeliveryPo delivery, ChannelResult result) {
        delivery.setStatus(result.getStatus().name());
        // 重试失败/跳过时结果不含新标识，不能把首次发送已绑定的标识清空
        if (StringUtils.hasText(result.getProviderMessageId())) {
            delivery.setProviderMessageId(truncate(result.getProviderMessageId(), PROVIDER_MESSAGE_ID_MAX_LENGTH));
        }
        delivery.setErrorMessage(truncate(result.getErrorMessage(), 512));
        delivery.setAttempts(delivery.getAttempts() == null ? 2 : delivery.getAttempts() + 1);
        delivery.setSentAt(LocalDateTime.now());
        deliveryMapper.updateById(delivery);
    }

    /**
     * 构造发送结果。
     *
     * @param record 消息记录
     * @param duplicate 是否幂等命中
     * @param deliveries 投递记录
     * @return 发送结果
     */
    private static SendMessageResult buildResult(MessageRecordPo record, boolean duplicate,
                                                 List<MessageDeliveryPo> deliveries) {
        SendMessageResult result = new SendMessageResult();
        result.setMessageId(record.getId());
        result.setDuplicate(duplicate);
        result.setStatus(record.getStatus());
        result.setDeliveries(deliveries.stream().map(MessageSendServiceImpl::toDeliveryVo).toList());
        return result;
    }

    /**
     * 投递记录转视图。
     *
     * @param delivery 投递记录
     * @return 视图
     */
    private static MessageDeliveryVO toDeliveryVo(MessageDeliveryPo delivery) {
        return MessageConverter.INSTANCE.toDeliveryVo(delivery);
    }

    /**
     * 截断文本。
     *
     * @param value 原值
     * @param max   最大长度
     * @return 截断值
     */
    private static String truncate(String value, int max) {
        if (value == null || value.length() <= max) {
            return value;
        }
        return value.substring(0, max);
    }
}
