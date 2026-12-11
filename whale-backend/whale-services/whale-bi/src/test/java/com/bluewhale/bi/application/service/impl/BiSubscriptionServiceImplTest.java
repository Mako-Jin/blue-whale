package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.SubscriptionSaveCommand;
import com.bluewhale.bi.application.service.BiChartService;
import com.bluewhale.bi.application.service.BiDashboardService;
import com.bluewhale.bi.application.view.ChartColumnView;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.ChartView;
import com.bluewhale.bi.application.view.SubscriptionView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.integration.BiMessagePort;
import com.bluewhale.bi.domain.model.BiSubscription;
import com.bluewhale.bi.domain.repository.BiSubscriptionRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.tenant.TenantContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

/**
 * 订阅用例测试：目标/表达式/渠道/接收人校验与推送结果回写。
 *
 * @author BlueWhale
 */
@ExtendWith(MockitoExtension.class)
class BiSubscriptionServiceImplTest {

    @Mock
    private BiSubscriptionRepository subscriptionRepository;

    @Mock
    private BiChartService chartService;

    @Mock
    private BiDashboardService dashboardService;

    @Mock
    private BiMessagePort messagePort;

    @InjectMocks
    private BiSubscriptionServiceImpl subscriptionService;

    @BeforeEach
    void setUp() {
        TenantContext.set(1L);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @Test
    @DisplayName("渠道不在白名单内时拒绝保存")
    void shouldRejectUnknownChannel() {
        when(chartService.detail(10L)).thenReturn(chart());
        SubscriptionSaveCommand command = command();
        command.setChannels(List.of("WECHAT"));

        BizException exception = assertThrows(BizException.class, () -> subscriptionService.create(command));
        assertEquals(BiErrorCode.SUBSCRIPTION_CHANNEL_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("非法 cron 拒绝保存")
    void shouldRejectInvalidCron() {
        when(chartService.detail(10L)).thenReturn(chart());
        SubscriptionSaveCommand command = command();
        command.setCron("not-a-cron");

        BizException exception = assertThrows(BizException.class, () -> subscriptionService.create(command));
        assertEquals(BiErrorCode.SUBSCRIPTION_CRON_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("接收人为空时拒绝保存")
    void shouldRejectEmptyRecipients() {
        when(chartService.detail(10L)).thenReturn(chart());
        SubscriptionSaveCommand command = command();
        command.setUserIds(List.of());

        BizException exception = assertThrows(BizException.class, () -> subscriptionService.create(command));
        assertEquals(BiErrorCode.SUBSCRIPTION_RECIPIENT_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("图表不存在时按目标非法处理，而不是透出图表错误码")
    void shouldRejectMissingChart() {
        when(chartService.detail(10L))
                .thenThrow(BiErrorCode.exception(BiErrorCode.CHART_NOT_FOUND));

        BizException exception = assertThrows(BizException.class,
                () -> subscriptionService.create(command()));
        assertEquals(BiErrorCode.SUBSCRIPTION_TARGET_INVALID, exception.getCode());
    }

    @Test
    @DisplayName("消息服务未配置时立即推送失败关闭")
    void shouldFailClosedWhenMessageDisabled() {
        when(messagePort.enabled()).thenReturn(false);
        when(subscriptionRepository.findById(1L)).thenReturn(Optional.of(subscription()));

        BizException exception = assertThrows(BizException.class, () -> subscriptionService.sendNow(1L));
        assertEquals(BiErrorCode.INTEGRATION_DISABLED, exception.getCode());
    }

    @Test
    @DisplayName("推送成功后回写 lastStatus=SUCCESS 并清空错误")
    void shouldMarkSuccessAfterSend() {
        BiSubscription subscription = subscription();
        subscription.setLastError("旧错误");
        when(subscriptionRepository.findById(1L)).thenReturn(Optional.of(subscription));
        when(messagePort.enabled()).thenReturn(true);
        when(chartService.detail(10L)).thenReturn(chart());
        when(chartService.previewData(10L)).thenReturn(chartData());
        when(messagePort.send(any(), anyString(), anyString(), anyString(), anyString(), anyString(),
                anyList(), anyList())).thenReturn("9001");

        SubscriptionView view = subscriptionService.sendNow(1L);

        assertEquals("SUCCESS", view.getLastStatus());
        assertEquals(null, view.getLastError());
    }

    /**
     * 构造默认命令。
     *
     * @return 命令
     */
    private SubscriptionSaveCommand command() {
        SubscriptionSaveCommand command = new SubscriptionSaveCommand();
        command.setName("每日销售");
        command.setTargetType("CHART");
        command.setChartId(10L);
        command.setCron("0 0 9 * * ?");
        command.setChannels(List.of("inapp"));
        command.setUserIds(List.of(2L, 2L, 3L));
        command.setStatus(1);
        return command;
    }

    /**
     * 构造订阅。
     *
     * @return 订阅
     */
    private BiSubscription subscription() {
        BiSubscription subscription = new BiSubscription();
        subscription.setId(1L);
        subscription.setTenantId(1L);
        subscription.setName("每日销售");
        subscription.setTargetType(BiSubscription.TARGET_CHART);
        subscription.setChartId(10L);
        subscription.setCron("0 0 9 * * ?");
        subscription.setChannels(List.of("INAPP"));
        subscription.setRecipients(List.of(
                new com.bluewhale.bi.domain.model.BiSubscriptionRecipient(2L, null, null)));
        subscription.setStatus(1);
        subscription.setLastStatus("NEVER");
        return subscription;
    }

    /**
     * 构造图表视图。
     *
     * @return 图表
     */
    private ChartView chart() {
        ChartView chart = new ChartView();
        chart.setId(10L);
        chart.setCode("c1");
        chart.setName("销售趋势");
        chart.setDatasetId(20L);
        return chart;
    }

    /**
     * 构造图表数据。
     *
     * @return 图表数据
     */
    private ChartDataView chartData() {
        ChartColumnView month = new ChartColumnView();
        month.setKey("month");
        month.setLabel("月份");
        ChartColumnView amount = new ChartColumnView();
        amount.setKey("amount");
        amount.setLabel("销售额");
        ChartDataView data = new ChartDataView();
        data.setColumns(List.of(month, amount));
        data.setRows(List.of(List.of("2026-01", 100)));
        data.setTotal(1);
        return data;
    }

    @Test
    @DisplayName("同名订阅拒绝新建")
    void shouldRejectDuplicateName() {
        when(subscriptionRepository.findByName("每日销售")).thenReturn(Optional.of(subscription()));

        BizException exception = assertThrows(BizException.class,
                () -> subscriptionService.create(command()));
        assertEquals(BiErrorCode.SUBSCRIPTION_NAME_CONFLICT, exception.getCode());
        assertTrue(exception.getMessage().contains("已存在"));
    }
}
