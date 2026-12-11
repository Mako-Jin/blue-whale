package com.bluewhale.bi.application.service.impl;

import com.bluewhale.bi.application.command.SubscriptionSaveCommand;
import com.bluewhale.bi.application.service.BiChartService;
import com.bluewhale.bi.application.service.BiDashboardService;
import com.bluewhale.bi.application.service.BiSubscriptionService;
import com.bluewhale.bi.application.view.ChartColumnView;
import com.bluewhale.bi.application.view.ChartDataView;
import com.bluewhale.bi.application.view.ChartView;
import com.bluewhale.bi.application.view.DashboardComponentDataView;
import com.bluewhale.bi.application.view.DashboardDataView;
import com.bluewhale.bi.application.view.DashboardView;
import com.bluewhale.bi.application.view.SubscriptionView;
import com.bluewhale.bi.domain.exception.BiErrorCode;
import com.bluewhale.bi.domain.integration.BiMessagePort;
import com.bluewhale.bi.domain.model.BiSubscription;
import com.bluewhale.bi.domain.model.BiSubscriptionRecipient;
import com.bluewhale.bi.domain.repository.BiSubscriptionRepository;
import com.bluewhale.common.core.exception.BizException;
import com.bluewhale.common.core.result.PageResult;
import com.bluewhale.common.tenant.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * BI 订阅用例实现。
 *
 * <p><b>推送内容</b>：图表订阅推送「行数 + 列 + 前几行样例」，大屏订阅推送「版本 + 组件数 +
 * 取数失败组件」；两者都是纯文本摘要，不把整份结果塞进消息正文（消息体上限 8000 字，
 * 且站内信不是报表载体——要明细请走导出）。</p>
 *
 * <p><b>失败可见</b>：无论手动还是调度，推送结果都回写 {@code last_status / last_error /
 * last_send_at}；调度线程不会因为某条订阅失败而中断后续订阅。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BiSubscriptionServiceImpl implements BiSubscriptionService {

    /** 单页最多返回条数 */
    private static final int MAX_PAGE_SIZE = 100;

    /** 允许的推送渠道 */
    private static final Set<String> CHANNELS = Set.of("INAPP", "EMAIL", "SMS", "IM");

    /** 消息业务类型 */
    private static final String BIZ_TYPE = "BI_SUBSCRIPTION";

    /** 手动触发 */
    private static final String TRIGGER_MANUAL = "manual";

    /** 调度触发 */
    private static final String TRIGGER_SCHEDULE = "cron";

    /** 成功 */
    private static final String STATUS_SUCCESS = "SUCCESS";

    /** 失败 */
    private static final String STATUS_FAILED = "FAILED";

    /** 从未推送 */
    private static final String STATUS_NEVER = "NEVER";

    /** 错误信息入库长度上限 */
    private static final int MAX_ERROR_LENGTH = 900;

    /** 消息正文长度上限（消息服务限制 8000，这里留余量） */
    private static final int MAX_CONTENT_LENGTH = 4_000;

    /** 标题长度上限 */
    private static final int MAX_TITLE_LENGTH = 128;

    /** 正文样例最多展示行数 */
    private static final int SAMPLE_ROWS = 2;

    /** 正文最多展示列数 */
    private static final int MAX_COLUMNS = 20;

    /** 调度幂等键时间格式（同一分钟重复触发只发一条） */
    private static final DateTimeFormatter MINUTE = DateTimeFormatter.ofPattern("yyyyMMddHHmm");

    private final BiSubscriptionRepository repository;

    private final BiChartService chartService;

    private final BiDashboardService dashboardService;

    private final BiMessagePort messagePort;

    @Override
    public PageResult<SubscriptionView> page(int current, int size, Integer status) {
        TenantContext.requireId();
        int pageNo = Math.max(current, 1);
        int pageSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        List<BiSubscription> subscriptions = repository.page(status, pageNo, pageSize);
        List<SubscriptionView> records = subscriptions.stream().map(this::toView).toList();
        return PageResult.of(records, repository.count(status), pageNo, pageSize);
    }

    @Override
    public SubscriptionView detail(Long id) {
        TenantContext.requireId();
        return toView(require(id));
    }

    @Override
    public SubscriptionView create(SubscriptionSaveCommand command) {
        TenantContext.requireId();
        String name = command.getName().trim();
        repository.findByName(name).ifPresent(existing -> {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_NAME_CONFLICT);
        });
        BiSubscription subscription = new BiSubscription();
        subscription.setStatus(command.getStatus() == null ? 1 : normalizeStatus(command.getStatus()));
        subscription.setLastStatus(STATUS_NEVER);
        apply(subscription, command);
        repository.insert(subscription);
        return toView(subscription);
    }

    @Override
    public SubscriptionView update(Long id, SubscriptionSaveCommand command) {
        TenantContext.requireId();
        BiSubscription subscription = require(id);
        String name = command.getName().trim();
        if (!name.equals(subscription.getName())) {
            repository.findByName(name).ifPresent(existing -> {
                if (!existing.getId().equals(id)) {
                    throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_NAME_CONFLICT);
                }
            });
        }
        if (command.getStatus() != null) {
            subscription.setStatus(normalizeStatus(command.getStatus()));
        }
        apply(subscription, command);
        repository.update(subscription);
        return toView(subscription);
    }

    @Override
    public void delete(Long id) {
        TenantContext.requireId();
        require(id);
        repository.deleteById(id);
    }

    @Override
    public SubscriptionView sendNow(Long id) {
        TenantContext.requireId();
        BiSubscription subscription = require(id);
        deliver(subscription, TRIGGER_MANUAL);
        return toView(subscription);
    }

    @Override
    public void sendForSchedule(Long id) {
        deliver(require(id), TRIGGER_SCHEDULE);
    }

    /**
     * 校验并写入订阅配置。
     *
     * @param subscription 订阅
     * @param command 命令
     */
    private void apply(BiSubscription subscription, SubscriptionSaveCommand command) {
        String targetType = StringUtils.hasText(command.getTargetType())
                ? command.getTargetType().trim().toUpperCase(Locale.ROOT)
                : BiSubscription.TARGET_CHART;
        subscription.setName(command.getName().trim());
        subscription.setTargetType(targetType);
        if (BiSubscription.TARGET_DASHBOARD.equals(targetType)) {
            subscription.setDashboardId(requireDashboard(command.getDashboardId()).getId());
            subscription.setChartId(null);
        } else {
            subscription.setChartId(requireChart(command.getChartId()).getId());
            subscription.setDashboardId(null);
        }
        subscription.setCron(requireCron(command.getCron()));
        subscription.setChannels(normalizeChannels(command.getChannels()));
        subscription.setRecipients(normalizeRecipients(command.getUserIds()));
        subscription.setDescription(StringUtils.hasText(command.getDescription())
                ? command.getDescription().trim() : null);
    }

    /**
     * 执行一次推送并回写结果。
     *
     * @param subscription 订阅
     * @param trigger 触发方式（manual / cron）
     */
    private void deliver(BiSubscription subscription, String trigger) {
        if (!messagePort.enabled()) {
            throw BiErrorCode.exception(BiErrorCode.INTEGRATION_DISABLED,
                    "whale-message 地址未配置（whale.bi.integration.message-base-url）");
        }
        long tenantId = TenantContext.requireId();
        try {
            MessageContent content = buildContent(subscription);
            String idempotencyKey = idempotencyKey(subscription, trigger);
            messagePort.send(tenantId, BIZ_TYPE, String.valueOf(subscription.getId()), idempotencyKey,
                    content.title, content.body, subscription.getChannels(), recipientIds(subscription));
            subscription.setLastStatus(STATUS_SUCCESS);
            subscription.setLastError(null);
            subscription.setLastSendAt(LocalDateTime.now());
            repository.update(subscription);
            log.info("BI 订阅推送完成: id={}, tenantId={}, trigger={}", subscription.getId(), tenantId, trigger);
        } catch (RuntimeException exception) {
            String message = messageOf(exception);
            subscription.setLastStatus(STATUS_FAILED);
            subscription.setLastError(truncate(message));
            subscription.setLastSendAt(LocalDateTime.now());
            repository.update(subscription);
            log.warn("BI 订阅推送失败: id={}, tenantId={}, trigger={}, reason={}",
                    subscription.getId(), tenantId, trigger, message);
            if (exception instanceof BizException bizException) {
                throw bizException;
            }
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_SEND_FAILED, message);
        }
    }

    /**
     * 构造推送标题与正文。
     *
     * @param subscription 订阅
     * @return 推送内容
     */
    private MessageContent buildContent(BiSubscription subscription) {
        String title = "【BI 订阅】" + subscription.getName();
        StringBuilder body = new StringBuilder();
        if (subscription.isChartTarget()) {
            ChartView chart = requireChart(subscription.getChartId());
            body.append("图表：").append(chart.getName()).append("（").append(chart.getCode()).append("）\n");
            if (StringUtils.hasText(chart.getDatasetName())) {
                body.append("数据集：").append(chart.getDatasetName()).append("\n");
            }
            ChartDataView data = chartService.previewData(chart.getId());
            body.append("数据行数：").append(data.getTotal());
            if (data.isTruncated()) {
                body.append("（已达行数上限，结果被截断）");
            }
            body.append("\n");
            appendSamples(body, data);
        } else {
            DashboardView dashboard = requireDashboard(subscription.getDashboardId());
            body.append("大屏：").append(dashboard.getName()).append("（").append(dashboard.getCode()).append("）\n");
            DashboardDataView data = dashboardService.publishedData(dashboard.getCode(), null);
            body.append("发布版本：v").append(data.getVersionNo()).append("\n");
            List<DashboardComponentDataView> components = data.getComponents();
            long failed = components.stream().filter(item -> StringUtils.hasText(item.getError())).count();
            body.append("组件：").append(components.size()).append(" 个，取数失败 ").append(failed).append(" 个\n");
            components.stream()
                    .filter(item -> StringUtils.hasText(item.getError()))
                    .limit(SAMPLE_ROWS + 1)
                    .forEach(item -> body.append("· 失败组件 ").append(item.getChartName())
                            .append("：").append(item.getError()).append("\n"));
        }
        body.append("推送时间：").append(LocalDateTime.now().withNano(0));
        return new MessageContent(truncateText(title, MAX_TITLE_LENGTH),
                truncateText(body.toString(), MAX_CONTENT_LENGTH));
    }

    /**
     * 追加图表样例行。
     *
     * @param body 正文
     * @param data 图表数据
     */
    private void appendSamples(StringBuilder body, ChartDataView data) {
        List<ChartColumnView> columns = data.getColumns() == null ? List.of() : data.getColumns();
        List<List<Object>> rows = data.getRows() == null ? List.of() : data.getRows();
        if (columns.isEmpty() || rows.isEmpty()) {
            body.append("（当前无数据）\n");
            return;
        }
        int limit = Math.min(columns.size(), MAX_COLUMNS);
        for (int index = 0; index < Math.min(rows.size(), SAMPLE_ROWS); index++) {
            List<Object> row = rows.get(index);
            body.append("样例").append(index + 1).append("：");
            for (int column = 0; column < limit; column++) {
                if (column > 0) {
                    body.append("，");
                }
                body.append(columns.get(column).getLabel()).append('=')
                        .append(column < row.size() ? row.get(column) : null);
            }
            body.append("\n");
        }
    }

    /**
     * 生成幂等键。
     *
     * @param subscription 订阅
     * @param trigger 触发方式
     * @return 幂等键
     */
    private String idempotencyKey(BiSubscription subscription, String trigger) {
        if (TRIGGER_SCHEDULE.equals(trigger)) {
            return "bi-sub-" + subscription.getId() + "-" + LocalDateTime.now().format(MINUTE);
        }
        return "bi-sub-" + subscription.getId() + "-" + trigger + "-" + System.currentTimeMillis();
    }

    /**
     * 取接收人用户ID。
     *
     * @param subscription 订阅
     * @return 用户ID列表
     */
    private List<Long> recipientIds(BiSubscription subscription) {
        List<Long> ids = new ArrayList<>();
        for (BiSubscriptionRecipient recipient : subscription.getRecipients()) {
            if (recipient.getUserId() != null) {
                ids.add(recipient.getUserId());
            }
        }
        return ids;
    }

    /**
     * 校验并返回图表。
     *
     * @param chartId 图表主键
     * @return 图表
     */
    private ChartView requireChart(Long chartId) {
        if (chartId == null) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_TARGET_INVALID, "图表ID不能为空");
        }
        try {
            return chartService.detail(chartId);
        } catch (BizException exception) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_TARGET_INVALID, exception.getMessage());
        }
    }

    /**
     * 校验并返回大屏。
     *
     * @param dashboardId 大屏主键
     * @return 大屏
     */
    private DashboardView requireDashboard(Long dashboardId) {
        if (dashboardId == null) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_TARGET_INVALID, "大屏ID不能为空");
        }
        try {
            return dashboardService.detail(dashboardId);
        } catch (BizException exception) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_TARGET_INVALID, exception.getMessage());
        }
    }

    /**
     * 校验 cron 表达式。
     *
     * @param cron 表达式
     * @return 规范化后的表达式
     */
    private String requireCron(String cron) {
        if (!StringUtils.hasText(cron)) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_CRON_INVALID, "表达式不能为空");
        }
        String expression = cron.trim();
        try {
            CronExpression parsed = CronExpression.parse(expression);
            if (parsed.next(LocalDateTime.now()) == null) {
                throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_CRON_INVALID, expression);
            }
        } catch (IllegalArgumentException exception) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_CRON_INVALID, expression);
        }
        return expression;
    }

    /**
     * 归一化渠道。
     *
     * @param channels 渠道列表
     * @return 去重后的渠道
     */
    private List<String> normalizeChannels(List<String> channels) {
        Set<String> normalized = new LinkedHashSet<>();
        if (channels != null) {
            for (String channel : channels) {
                if (!StringUtils.hasText(channel)) {
                    continue;
                }
                String code = channel.trim().toUpperCase(Locale.ROOT);
                if (!CHANNELS.contains(code)) {
                    throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_CHANNEL_INVALID, code);
                }
                normalized.add(code);
            }
        }
        if (normalized.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_CHANNEL_INVALID, "渠道为空");
        }
        return new ArrayList<>(normalized);
    }

    /**
     * 归一化接收人。
     *
     * @param userIds 用户ID列表
     * @return 接收人列表
     */
    private List<BiSubscriptionRecipient> normalizeRecipients(List<Long> userIds) {
        Set<Long> distinct = new LinkedHashSet<>();
        if (userIds != null) {
            for (Long userId : userIds) {
                if (userId == null || userId <= 0) {
                    throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_RECIPIENT_INVALID, "用户ID非法");
                }
                distinct.add(userId);
            }
        }
        if (distinct.isEmpty()) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_RECIPIENT_INVALID, "接收人不能为空");
        }
        List<BiSubscriptionRecipient> recipients = new ArrayList<>(distinct.size());
        for (Long userId : distinct) {
            recipients.add(new BiSubscriptionRecipient(userId, null, null));
        }
        return recipients;
    }

    /**
     * 按主键加载订阅。
     *
     * @param id 主键
     * @return 订阅
     */
    private BiSubscription require(Long id) {
        if (id == null) {
            throw BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_NOT_FOUND);
        }
        return repository.findById(id)
                .orElseThrow(() -> BiErrorCode.exception(BiErrorCode.SUBSCRIPTION_NOT_FOUND));
    }

    /**
     * 归一化状态（只接受 0/1）。
     *
     * @param status 状态
     * @return 归一化后的状态
     */
    private int normalizeStatus(int status) {
        return status == 0 ? 0 : 1;
    }

    /**
     * 截断错误信息。
     *
     * @param message 信息
     * @return 截断后的信息
     */
    private String truncate(String message) {
        if (message == null) {
            return null;
        }
        return message.length() > MAX_ERROR_LENGTH ? message.substring(0, MAX_ERROR_LENGTH) : message;
    }

    /**
     * 截断文本。
     *
     * @param text 文本
     * @param max 上限
     * @return 截断后的文本
     */
    private String truncateText(String text, int max) {
        if (text == null || text.length() <= max) {
            return text;
        }
        return text.substring(0, max - 3) + "...";
    }

    /**
     * 取异常可读信息。
     *
     * @param exception 异常
     * @return 信息
     */
    private String messageOf(RuntimeException exception) {
        String message = exception.getMessage();
        return StringUtils.hasText(message) ? message : exception.getClass().getSimpleName();
    }

    /**
     * 视图装配（目标名称按需回填，目标已删除时留空而不是让整页失败）。
     *
     * @param subscription 订阅
     * @return 视图
     */
    private SubscriptionView toView(BiSubscription subscription) {
        SubscriptionView view = new SubscriptionView();
        view.setId(subscription.getId());
        view.setName(subscription.getName());
        view.setTargetType(subscription.getTargetType());
        view.setChartId(subscription.getChartId());
        view.setDashboardId(subscription.getDashboardId());
        view.setCron(subscription.getCron());
        view.setChannels(subscription.getChannels());
        view.setUserIds(recipientIds(subscription));
        view.setStatus(subscription.getStatus());
        view.setLastStatus(subscription.getLastStatus());
        view.setLastError(subscription.getLastError());
        view.setLastSendAt(subscription.getLastSendAt());
        view.setDescription(subscription.getDescription());
        view.setUpdateTime(subscription.getUpdateTime());
        if (subscription.getChartId() != null) {
            view.setChartName(nameOfChart(subscription.getChartId()));
        }
        if (subscription.getDashboardId() != null) {
            view.setDashboardName(nameOfDashboard(subscription.getDashboardId()));
        }
        return view;
    }

    /**
     * 安全读取图表名称。
     *
     * @param chartId 图表主键
     * @return 名称；读取失败返回 {@code null}
     */
    private String nameOfChart(Long chartId) {
        try {
            return chartService.detail(chartId).getName();
        } catch (RuntimeException exception) {
            return null;
        }
    }

    /**
     * 安全读取大屏名称。
     *
     * @param dashboardId 大屏主键
     * @return 名称；读取失败返回 {@code null}
     */
    private String nameOfDashboard(Long dashboardId) {
        try {
            return dashboardService.detail(dashboardId).getName();
        } catch (RuntimeException exception) {
            return null;
        }
    }

    /**
     * 推送内容（标题 + 正文）。
     *
     * @param title 标题
     * @param body 正文
     */
    private record MessageContent(String title, String body) {
    }
}
