package com.bluewhale.message.service.impl;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.core.conditions.Wrapper;
import com.baomidou.mybatisplus.core.metadata.TableInfoHelper;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import com.bluewhale.message.channel.ChannelGuard;
import com.bluewhale.message.channel.ChannelMessage;
import com.bluewhale.message.channel.ChannelResult;
import com.bluewhale.message.channel.MessageChannelSender;
import com.bluewhale.message.config.MessageChannelProperties;
import com.bluewhale.message.config.MessageLocaleProperties;
import com.bluewhale.message.config.MessageRecipientProperties;
import com.bluewhale.message.config.MessageSendProperties;
import com.bluewhale.message.dto.MessageRecipient;
import com.bluewhale.message.dto.SendMessageRequest;
import com.bluewhale.message.po.MessageDeliveryPo;
import com.bluewhale.message.po.MessageRecordPo;
import com.bluewhale.message.po.MessageTemplatePo;
import com.bluewhale.message.enums.MessageChannel;
import com.bluewhale.message.enums.MessagePriority;
import com.bluewhale.message.mapper.MessageDeliveryMapper;
import com.bluewhale.message.mapper.MessageRecordMapper;
import com.bluewhale.message.support.AuthRecipientGroupClient;
import com.bluewhale.message.support.AuthUserLocaleClient;
import com.bluewhale.message.support.MessageLocaleResolver;
import com.bluewhale.message.support.MessageTemplateLookup;
import com.bluewhale.message.support.MessageMetrics;
import com.bluewhale.message.support.MessageRecipientResolver;
import com.bluewhale.message.vo.SendMessageResult;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.apache.ibatis.builder.MapperBuilderAssistant;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.stubbing.Answer;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * {@link MessageSendServiceImpl} 发送内核单元测试。
 *
 * @author BlueWhale
 */
class MessageSendServiceImplTest {

    private final MessageRecordMapper recordMapper = mock(MessageRecordMapper.class);

    private final MessageDeliveryMapper deliveryMapper = mock(MessageDeliveryMapper.class);

    private final MessageTemplateLookup templateLookup = mock(MessageTemplateLookup.class);

    private final ObjectMapper objectMapper = new ObjectMapper();

    private final MessageChannelProperties properties = new MessageChannelProperties();

    private final MessageSendProperties sendProperties = new MessageSendProperties();

    /** 捕获提交到异步线程池的任务，测试中手动执行以获得确定的时序 */
    private final List<Runnable> tasks = new ArrayList<>();

    /** 捕获提交到异步调度器的优先级 */
    private final List<MessagePriority> submittedPriorities = new ArrayList<>();

    private final MessageRecipientProperties recipientProperties = new MessageRecipientProperties();

    private final AuthRecipientGroupClient groupClient = mock(AuthRecipientGroupClient.class);

    private final MessageRecipientResolver recipientResolver = new MessageRecipientResolver(
            recipientProperties, groupClient);

    private final MessageLocaleProperties localeProperties = new MessageLocaleProperties();

    private final AuthUserLocaleClient localeClient = mock(AuthUserLocaleClient.class);

    private final MessageLocaleResolver localeResolver = new MessageLocaleResolver(
            localeProperties, localeClient);

    /**
     * 初始化 MyBatis-Plus 表元数据，预热 lambda 列缓存。
     *
     * <p>{@code claimDispatch}/{@code releaseToPending} 用 {@code LambdaUpdateWrapper.set(...)}
     * 立刻解析实体 lambda 为列名，而纯 Mockito 单测里没有 MyBatis 扫描 Mapper 的过程，
     * lambda 缓存为空会抛 {@code MybatisPlusException: can not find lambda cache}。
     * 该异常是否触发取决于测试执行顺序（是否有别的测试先预热），会让 CI 偶发失败，
     * 因此显式初始化，消除顺序依赖。</p>
     */
    @BeforeAll
    static void initTableInfo() {
        MybatisConfiguration configuration = new MybatisConfiguration();
        MapperBuilderAssistant assistant = new MapperBuilderAssistant(configuration, "");
        TableInfoHelper.initTableInfo(assistant, MessageRecordPo.class);
        TableInfoHelper.initTableInfo(assistant, MessageDeliveryPo.class);
        TableInfoHelper.initTableInfo(assistant, MessageTemplatePo.class);
    }

    /**
     * 构造带指定渠道适配器的发送服务。
     *
     * @param senders 渠道适配器
     * @return 发送服务
     */
    private MessageSendServiceImpl service(MessageChannelSender... senders) {
        stubInsert();
        return new MessageSendServiceImpl(recordMapper, deliveryMapper, templateLookup,
                objectMapper, properties, List.of(senders), new ChannelGuard(),
                new MessageMetrics(new SimpleMeterRegistry()), sendProperties,
                (priority, task) -> {
                    submittedPriorities.add(priority);
                    tasks.add(task);
                }, recipientResolver, localeResolver);
    }

    /**
     * 执行已提交的异步投递任务。
     */
    private void runTasks() {
        List<Runnable> pending = new ArrayList<>(tasks);
        tasks.clear();
        pending.forEach(Runnable::run);
    }

    /**
     * 模拟 MyBatis-Plus 插入回填主键。
     */
    private void stubInsert() {
        AtomicInteger deliveryId = new AtomicInteger(2000);
        doAnswer(invocation -> {
            MessageRecordPo record = invocation.getArgument(0);
            record.setId(1001L);
            return 1;
        }).when(recordMapper).insert(any(MessageRecordPo.class));
        doAnswer(invocation -> {
            MessageDeliveryPo delivery = invocation.getArgument(0);
            delivery.setId((long) deliveryId.incrementAndGet());
            return 1;
        }).when(deliveryMapper).insert(any(MessageDeliveryPo.class));
        when(recordMapper.updateById(any(MessageRecordPo.class))).thenReturn(1);
    }

    @Test
    @DisplayName("模板渲染生效，INAPP+SMS 聚合为 SENT")
    void shouldRenderTemplateAndAggregateStatus() {
        MessageTemplatePo template = new MessageTemplatePo();
        template.setTemplateCode("SYSTEM_NOTICE");
        template.setTitleTemplate("通知-${name}");
        template.setContentTemplate("内容-${name}");
        template.setStatus(1);
        when(templateLookup.require(eq("SYSTEM_NOTICE"), any())).thenReturn(template);
        when(templateLookup.find(eq("SYSTEM_NOTICE"), any())).thenReturn(template);

        MessageChannelSender inapp = sender(MessageChannel.INAPP, ChannelResult.sent("1001"));
        MessageChannelSender sms = sender(MessageChannel.SMS, ChannelResult.mocked());
        SendMessageRequest request = request(List.of("INAPP", "SMS"), "SYSTEM_NOTICE");

        SendMessageResult result = service(inapp, sms).send(request);

        assertEquals("SENT", result.getStatus());
        assertEquals(2, result.getDeliveries().size());
        ArgumentCaptor<MessageRecordPo> captor = ArgumentCaptor.forClass(MessageRecordPo.class);
        verify(recordMapper).insert(captor.capture());
        MessageRecordPo inserted = captor.getValue();
        assertEquals("通知-蓝鲸", inserted.getTitle());
        assertEquals("内容-蓝鲸", inserted.getContent());
        assertEquals("INAPP,SMS", inserted.getChannels());
        assertEquals("SENT", inserted.getStatus());
    }

    @Test
    @DisplayName("消息已过期时不调用渠道，投递记 EXPIRED")
    void shouldExpireWithoutCallingChannel() {
        MessageChannelSender inapp = sender(MessageChannel.INAPP, ChannelResult.sent("1001"));
        SendMessageRequest request = request(List.of("INAPP"), null);
        request.setExpireAt(LocalDateTime.now().minusMinutes(1));

        SendMessageResult result = service(inapp).send(request);

        assertEquals("EXPIRED", result.getStatus());
        assertEquals("EXPIRED", result.getDeliveries().get(0).getStatus());
        verify(inapp, never()).send(any());
    }

    @Test
    @DisplayName("幂等命中返回既有消息且不重复插入")
    void shouldReturnExistingOnIdempotencyHit() {
        MessageRecordPo existing = new MessageRecordPo();
        existing.setId(9L);
        existing.setStatus("SENT");
        existing.setIdempotencyKey("k-1");
        MessageDeliveryPo delivery = new MessageDeliveryPo();
        delivery.setId(99L);
        delivery.setStatus("SENT");
        when(recordMapper.selectOne(any(Wrapper.class))).thenReturn(existing);
        when(deliveryMapper.selectList(any(Wrapper.class))).thenReturn(List.of(delivery));
        SendMessageRequest request = request(List.of("INAPP"), null);
        request.setIdempotencyKey("k-1");

        SendMessageResult result = service(sender(MessageChannel.INAPP, ChannelResult.sent("9"))).send(request);

        assertTrue(result.isDuplicate());
        assertEquals(9L, result.getMessageId());
        assertEquals(1, result.getDeliveries().size());
        verify(recordMapper, never()).insert(any(MessageRecordPo.class));
    }

    @Test
    @DisplayName("单渠道失败不阻断其它渠道，状态为 PARTIAL")
    void shouldIsolateChannelFailure() {
        MessageChannelSender inapp = sender(MessageChannel.INAPP, ChannelResult.sent("1001"));
        MessageChannelSender sms = sender(MessageChannel.SMS, ChannelResult.failed("网关超时"));

        SendMessageResult result = service(inapp, sms).send(request(List.of("INAPP", "SMS"), null));

        assertEquals("PARTIAL", result.getStatus());
        assertEquals(2, result.getDeliveries().size());
        assertEquals("SENT", result.getDeliveries().get(0).getStatus());
        assertEquals("FAILED", result.getDeliveries().get(1).getStatus());
    }

    @Test
    @DisplayName("外部渠道全部 mock 时状态为 MOCKED")
    void shouldMarkMockedWhenAllChannelsMock() {
        MessageChannelSender email = sender(MessageChannel.EMAIL, ChannelResult.mocked());
        MessageChannelSender im = sender(MessageChannel.IM, ChannelResult.mocked());

        SendMessageResult result = service(email, im).send(request(List.of("EMAIL", "IM"), null));

        assertEquals("MOCKED", result.getStatus());
        assertFalse(result.isDuplicate());
        assertEquals(2, result.getDeliveries().size());
        assertTrue(result.getDeliveries().stream().allMatch(d -> "MOCKED".equals(d.getStatus())));
    }

    @Test
    @DisplayName("未注册渠道适配器时记为 SKIPPED，不影响已注册渠道")
    void shouldSkipChannelWithoutSender() {
        SendMessageResult result = service(sender(MessageChannel.INAPP, ChannelResult.sent("1001")))
                .send(request(List.of("INAPP", "SMS"), null));

        assertEquals("SENT", result.getStatus());
        assertEquals(2, result.getDeliveries().size());
        assertEquals("SKIPPED", result.getDeliveries().get(1).getStatus());
    }

    @Test
    @DisplayName("mock 模式下拒绝重试，避免假恢复")
    void shouldRejectRetryInMockMode() {
        properties.setMock(true);
        MessageRecordPo record = new MessageRecordPo();
        record.setId(1001L);
        when(recordMapper.selectById(1001L)).thenReturn(record);

        assertThrows(BizException.class, () -> service().retry(1001L));
        verify(deliveryMapper, never()).updateById(any(MessageDeliveryPo.class));
    }

    @Test
    @DisplayName("没有失败投递时拒绝重试")
    void shouldRejectRetryWithoutFailedDelivery() {
        properties.setMock(false);
        MessageRecordPo record = new MessageRecordPo();
        record.setId(1001L);
        record.setStatus("SENT");
        when(recordMapper.selectById(1001L)).thenReturn(record);
        MessageDeliveryPo delivery = new MessageDeliveryPo();
        delivery.setId(2001L);
        delivery.setMessageId(1001L);
        delivery.setStatus("SENT");
        when(deliveryMapper.selectList(any(Wrapper.class))).thenReturn(List.of(delivery));

        assertThrows(BizException.class, () -> service().retry(1001L));
    }

    @Test
    @DisplayName("重试失败投递后回写状态与尝试次数")
    void shouldRetryFailedDelivery() {
        properties.setMock(false);
        MessageRecordPo record = new MessageRecordPo();
        record.setId(1001L);
        record.setStatus("PARTIAL");
        record.setPayloadJson("{\"name\":\"蓝鲸\"}");
        when(recordMapper.selectById(1001L)).thenReturn(record);
        MessageDeliveryPo failed = new MessageDeliveryPo();
        failed.setId(2001L);
        failed.setMessageId(1001L);
        failed.setChannel("EMAIL");
        failed.setRecipient("user@example.com");
        failed.setStatus("FAILED");
        failed.setErrorMessage("网关超时");
        failed.setAttempts(1);
        when(deliveryMapper.selectList(any(Wrapper.class))).thenReturn(List.of(failed));

        SendMessageResult result = service(sender(MessageChannel.EMAIL, ChannelResult.sent("p-1")))
                .retry(1001L);

        assertEquals("SENT", result.getStatus());
        assertEquals("SENT", failed.getStatus());
        assertEquals(2, failed.getAttempts());
        verify(deliveryMapper).updateById(eq(failed));
    }

    @Test
    @DisplayName("标题与正文同时为空时拒绝发送")
    void shouldRejectEmptyMessage() {
        SendMessageRequest request = request(List.of("INAPP"), null);
        request.setTitle(null);
        request.setContent(null);

        assertThrows(BizException.class,
                () -> service(sender(MessageChannel.INAPP, ChannelResult.sent("1001"))).send(request));
        verify(recordMapper, never()).insert(any(MessageRecordPo.class));
    }

    @Test
    @DisplayName("async=true 时立即返回 PENDING，后台任务完成后回写状态")
    void shouldDispatchAsynchronously() {
        MessageChannelSender inapp = sender(MessageChannel.INAPP, ChannelResult.sent("1001"));
        SendMessageRequest request = request(List.of("INAPP"), null);
        request.setAsync(true);

        SendMessageResult result = service(inapp).send(request);

        assertEquals("PENDING", result.getStatus());
        assertTrue(result.getDeliveries().isEmpty());
        verify(inapp, never()).send(any(ChannelMessage.class));

        MessageRecordPo inserted = captureInserted();
        assertEquals("PENDING", inserted.getStatus());
        assertEquals(MessagePriority.NORMAL.getCode(), inserted.getPriority());
        assertTrue(inserted.getRecipientsJson().contains("user@example.com"));

        when(recordMapper.selectById(1001L)).thenReturn(inserted);
        when(recordMapper.update(any(), any(Wrapper.class))).thenReturn(1);
        runTasks();

        verify(inapp).send(any(ChannelMessage.class));
        assertEquals("SENT", inserted.getStatus());
        verify(recordMapper).updateById(inserted);
    }

    @Test
    @DisplayName("全局开启异步后未显式指定 async 的请求也走后台投递")
    void shouldDispatchAsyncWhenGloballyEnabled() {
        sendProperties.setEnabled(true);
        MessageChannelSender inapp = sender(MessageChannel.INAPP, ChannelResult.sent("1001"));

        SendMessageResult result = service(inapp).send(request(List.of("INAPP"), null));

        assertEquals("PENDING", result.getStatus());
        assertEquals(1, tasks.size());
        verify(inapp, never()).send(any(ChannelMessage.class));
    }

    @Test
    @DisplayName("请求优先级落库并按该优先级提交异步投递")
    void shouldPersistPriorityAndSubmitWithIt() {
        MessageChannelSender inapp = sender(MessageChannel.INAPP, ChannelResult.sent("1001"));
        SendMessageRequest request = request(List.of("INAPP"), null);
        request.setAsync(true);
        request.setPriority("high");

        SendMessageResult result = service(inapp).send(request);

        assertEquals("PENDING", result.getStatus());
        assertEquals(MessagePriority.HIGH.getCode(), captureInserted().getPriority());
        assertEquals(List.of(MessagePriority.HIGH), submittedPriorities);
    }

    @Test
    @DisplayName("抢占失败时跳过投递，避免重复发送")
    void shouldSkipWhenClaimFails() {
        MessageChannelSender inapp = sender(MessageChannel.INAPP, ChannelResult.sent("1001"));
        SendMessageRequest request = request(List.of("INAPP"), null);
        request.setAsync(true);
        service(inapp).send(request);

        MessageRecordPo inserted = captureInserted();
        when(recordMapper.selectById(1001L)).thenReturn(inserted);
        when(recordMapper.update(any(), any(Wrapper.class))).thenReturn(0);
        runTasks();

        verify(inapp, never()).send(any(ChannelMessage.class));
        assertEquals("PENDING", inserted.getStatus());
    }

    @Test
    @DisplayName("异步投递回填租户上下文并在结束后清理")
    void shouldRestoreTenantContextInAsyncDispatch() {
        AtomicReference<Long> seenTenant = new AtomicReference<>();
        MessageChannelSender inapp = mock(MessageChannelSender.class);
        when(inapp.channel()).thenReturn(MessageChannel.INAPP);
        doAnswer(invocation -> {
            seenTenant.set(TenantContext.get());
            return ChannelResult.sent("1001");
        }).when(inapp).send(any(ChannelMessage.class));
        SendMessageRequest request = request(List.of("INAPP"), null);
        request.setAsync(true);
        service(inapp).send(request);

        MessageRecordPo inserted = captureInserted();
        when(recordMapper.selectById(1001L)).thenReturn(inserted);
        when(recordMapper.update(any(), any(Wrapper.class))).thenReturn(1);
        runTasks();

        assertEquals(1L, seenTenant.get());
        assertNull(TenantContext.get());
    }

    @Test
    @DisplayName("接收人组展开结果落库并参与逐人投递")
    void shouldPersistExpandedGroupRecipients() {
        when(groupClient.listMemberUserIds(1L, "tenant_admin")).thenReturn(List.of(2001L, 2002L));
        MessageChannelSender inapp = sender(MessageChannel.INAPP, ChannelResult.sent("1001"));
        SendMessageRequest request = request(List.of("INAPP"), null);
        request.setRecipientGroup("tenant_admin");

        service(inapp).send(request);

        MessageRecordPo inserted = captureInserted();
        assertTrue(inserted.getRecipientsJson().contains("2001"));
        assertTrue(inserted.getRecipientsJson().contains("2002"));
        verify(deliveryMapper, times(3)).insert(any(MessageDeliveryPo.class));
    }

    @Test
    @DisplayName("多语言接收人各收各的语言，投递记录写明本次语言")
    void shouldRenderPerRecipientLocale() {
        stubTemplates(templatePair());
        localeClientStub(Map.of(2001L, "zh-CN", 2002L, "en-US"));
        MessageChannelSender email = sender(MessageChannel.EMAIL, ChannelResult.sent("p-1"));

        SendMessageResult result = service(email).send(bilingualRequest());

        ArgumentCaptor<ChannelMessage> sent = ArgumentCaptor.forClass(ChannelMessage.class);
        verify(email, times(2)).send(sent.capture());
        assertEquals(List.of("内容-蓝鲸", "Body-蓝鲸"),
                sent.getAllValues().stream().map(ChannelMessage::getContent).toList());
        assertEquals("zh-CN", result.getDeliveries().get(0).getLocale());
        assertEquals("en-US", result.getDeliveries().get(1).getLocale());
        // 多语言广播无法用一条记录表达，记录层回落默认语言
        MessageRecordPo inserted = captureInserted();
        assertEquals("zh-CN", inserted.getLocale());
        assertEquals("内容-蓝鲸", inserted.getContent());
    }

    @Test
    @DisplayName("请求显式语言覆盖用户配置，记录层与投递全按该语言")
    void shouldPreferExplicitLocale() {
        stubTemplates(templatePair());
        localeClientStub(Map.of(2001L, "zh-CN", 2002L, "zh-CN"));
        SendMessageRequest request = bilingualRequest();
        request.setLocale("en-US");
        MessageChannelSender email = sender(MessageChannel.EMAIL, ChannelResult.sent("p-1"));

        service(email).send(request);

        ArgumentCaptor<ChannelMessage> sent = ArgumentCaptor.forClass(ChannelMessage.class);
        verify(email, times(2)).send(sent.capture());
        assertTrue(sent.getAllValues().stream().allMatch(message -> "Body-蓝鲸".equals(message.getContent())));
        assertEquals("en-US", captureInserted().getLocale());
        assertEquals("Notice-蓝鲸", captureInserted().getTitle());
    }

    @Test
    @DisplayName("语言解析无结果时回落默认语言，不阻断投递")
    void shouldFallbackToDefaultLocale() {
        stubTemplates(templatePair());
        localeClientStub(Map.of());
        MessageChannelSender email = sender(MessageChannel.EMAIL, ChannelResult.sent("p-1"));

        SendMessageResult result = service(email).send(bilingualRequest());

        assertEquals(2, result.getDeliveries().size());
        assertTrue(result.getDeliveries().stream().allMatch(delivery -> "zh-CN".equals(delivery.getLocale())));
    }

    @Test
    @DisplayName("目标语言缺译文时回落中文模板，投递语言仍记接收人语言")
    void shouldFallbackToChineseTemplate() {
        Map<String, MessageTemplatePo> chineseOnly = new HashMap<>();
        chineseOnly.put("zh-CN", template("zh-CN", "通知-${name}", "内容-${name}"));
        stubTemplates(chineseOnly);
        localeClientStub(Map.of(2001L, "zh-CN", 2002L, "en-US"));
        MessageChannelSender email = sender(MessageChannel.EMAIL, ChannelResult.sent("p-1"));

        SendMessageResult result = service(email).send(bilingualRequest());

        ArgumentCaptor<ChannelMessage> sent = ArgumentCaptor.forClass(ChannelMessage.class);
        verify(email, times(2)).send(sent.capture());
        assertTrue(sent.getAllValues().stream().allMatch(message -> "内容-蓝鲸".equals(message.getContent())));
        assertEquals("en-US", result.getDeliveries().get(1).getLocale());
    }

    @Test
    @DisplayName("单人通知按接收人语言落记录层，站内信因此也本地化")
    void shouldLocalizeRecordForSingleRecipient() {
        stubTemplates(templatePair());
        localeClientStub(Map.of(1001L, "en-US"));
        MessageChannelSender inapp = sender(MessageChannel.INAPP, ChannelResult.sent("1001"));

        service(inapp).send(request(List.of("INAPP"), "SYSTEM_NOTICE"));

        MessageRecordPo inserted = captureInserted();
        assertEquals("en-US", inserted.getLocale());
        assertEquals("Notice-蓝鲸", inserted.getTitle());
        assertEquals("Body-蓝鲸", inserted.getContent());
    }

    @Test
    @DisplayName("生产者显式标题不被模板标题顶掉，只有正文按语言本地化")
    void shouldKeepExplicitTitleAcrossLocales() {
        stubTemplates(templatePair());
        localeClientStub(Map.of(2001L, "zh-CN", 2002L, "en-US"));
        SendMessageRequest request = bilingualRequest();
        request.setTitle("人工标题");
        request.setContent(null);
        MessageChannelSender email = sender(MessageChannel.EMAIL, ChannelResult.sent("p-1"));

        service(email).send(request);

        ArgumentCaptor<ChannelMessage> sent = ArgumentCaptor.forClass(ChannelMessage.class);
        verify(email, times(2)).send(sent.capture());
        assertTrue(sent.getAllValues().stream().allMatch(message -> "人工标题".equals(message.getTitle())));
        assertEquals(List.of("内容-蓝鲸", "Body-蓝鲸"),
                sent.getAllValues().stream().map(ChannelMessage::getContent).toList());
    }

    @Test
    @DisplayName("重试按投递记录的语言重渲染，不再发记录层语言")
    void shouldRetryWithDeliveryLocale() {
        properties.setMock(false);
        MessageRecordPo record = new MessageRecordPo();
        record.setId(1001L);
        record.setStatus("PARTIAL");
        record.setTemplateCode("SYSTEM_NOTICE");
        record.setLocale("zh-CN");
        record.setTitle("通知-蓝鲸");
        record.setContent("内容-蓝鲸");
        record.setPayloadJson("{\"name\":\"蓝鲸\"}");
        when(recordMapper.selectById(1001L)).thenReturn(record);
        MessageDeliveryPo failed = new MessageDeliveryPo();
        failed.setId(2001L);
        failed.setMessageId(1001L);
        failed.setChannel("EMAIL");
        failed.setRecipient("user@example.com");
        failed.setLocale("en-US");
        failed.setStatus("FAILED");
        failed.setAttempts(1);
        when(deliveryMapper.selectList(any(Wrapper.class))).thenReturn(List.of(failed));
        stubTemplates(templatePair());
        MessageChannelSender email = sender(MessageChannel.EMAIL, ChannelResult.sent("p-1"));

        service(email).retry(1001L);

        ArgumentCaptor<ChannelMessage> sent = ArgumentCaptor.forClass(ChannelMessage.class);
        verify(email).send(sent.capture());
        assertEquals("Notice-蓝鲸", sent.getValue().getTitle());
        assertEquals("Body-蓝鲸", sent.getValue().getContent());
        assertEquals("en-US", failed.getLocale());
    }

    /**
     * 中英模板对（同编码各一份）。
     *
     * @return 语言到模板
     */
    private static Map<String, MessageTemplatePo> templatePair() {
        Map<String, MessageTemplatePo> templates = new HashMap<>();
        templates.put("zh-CN", template("zh-CN", "通知-${name}", "内容-${name}"));
        templates.put("en-US", template("en-US", "Notice-${name}", "Body-${name}"));
        return templates;
    }

    /**
     * 构造指定语言的模板。
     *
     * @param locale  模板语言
     * @param title   标题模板
     * @param content 正文模板
     * @return 模板实体
     */
    private static MessageTemplatePo template(String locale, String title, String content) {
        MessageTemplatePo template = new MessageTemplatePo();
        template.setTemplateCode("SYSTEM_NOTICE");
        template.setLocale(locale);
        template.setTitleTemplate(title);
        template.setContentTemplate(content);
        template.setStatus(1);
        return template;
    }

    /**
     * 按语言返回模板：模板查询包装器里带 locale 参数值，据此挑对应语言版本。
     *
     * @param byLocale 语言到模板
     */
    private void stubTemplates(Map<String, MessageTemplatePo> byLocale) {
        Answer<MessageTemplatePo> answer =
                invocation -> byLocale.get(invocation.getArgument(1, String.class));
        when(templateLookup.find(any(), any())).thenAnswer(answer);
        when(templateLookup.require(any(), any())).thenAnswer(answer);
    }

    /**
     * 桩接用户语言批量解析结果。
     *
     * @param locales 用户 ID 到语言
     */
    private void localeClientStub(Map<Long, String> locales) {
        when(localeClient.resolveBatch(any(), anyList())).thenReturn(locales);
    }

    /**
     * 构造中英双接收人请求（2001 中文 / 2002 英文）。
     *
     * @return 请求
     */
    private static SendMessageRequest bilingualRequest() {
        MessageRecipient chinese = new MessageRecipient();
        chinese.setUserId(2001L);
        chinese.setEmail("zh@example.com");
        MessageRecipient english = new MessageRecipient();
        english.setUserId(2002L);
        english.setEmail("en@example.com");

        SendMessageRequest request = new SendMessageRequest();
        request.setTenantId(1L);
        request.setBizType("PM_TASK");
        request.setTemplateCode("SYSTEM_NOTICE");
        request.setPayload(Map.of("name", "蓝鲸"));
        request.setChannels(List.of("EMAIL"));
        request.setRecipients(List.of(chinese, english));
        return request;
    }

    /**
     * 取出最近一次插入的消息记录。
     *
     * @return 插入的消息记录
     */
    private MessageRecordPo captureInserted() {
        ArgumentCaptor<MessageRecordPo> captor = ArgumentCaptor.forClass(MessageRecordPo.class);
        verify(recordMapper).insert(captor.capture());
        return captor.getValue();
    }

    /**
     * 构造渠道适配器 mock。
     *
     * @param channel 渠道
     * @param result  固定返回结果
     * @return 适配器 mock
     */
    private static MessageChannelSender sender(MessageChannel channel, ChannelResult result) {
        MessageChannelSender sender = mock(MessageChannelSender.class);
        when(sender.channel()).thenReturn(channel);
        when(sender.send(any(ChannelMessage.class))).thenReturn(result);
        return sender;
    }

    /**
     * 构造发送请求。
     *
     * @param channels     渠道
     * @param templateCode 模板编码
     * @return 请求
     */
    private static SendMessageRequest request(List<String> channels, String templateCode) {
        MessageRecipient recipient = new MessageRecipient();
        recipient.setUserId(1001L);
        recipient.setEmail("user@example.com");
        recipient.setPhone("13800000000");

        SendMessageRequest request = new SendMessageRequest();
        request.setTenantId(1L);
        request.setBizType("PM_TASK");
        request.setBizId("T-1001");
        request.setTemplateCode(templateCode);
        if (templateCode == null) {
            // 无模板时显式给标题/正文，避免命中"标题与正文不能同时为空"校验
            request.setTitle("标题");
            request.setContent("正文");
        }
        request.setPayload(Map.of("name", "蓝鲸"));
        request.setChannels(channels);
        request.setRecipients(List.of(recipient));
        return request;
    }
}
