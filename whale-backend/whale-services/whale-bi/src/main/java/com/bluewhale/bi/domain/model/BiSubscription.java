package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * BI 定时订阅。
 *
 * <p>订阅的目标是「图表」或「大屏」二选一：图表订阅推送该图表最近一次取数摘要，
 * 大屏订阅推送已发布快照的组件健康摘要。目标类型与主键必须成对出现，
 * 否则调度时无法判断该读哪份数据。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiSubscription {

    /** 订阅目标：图表 */
    public static final String TARGET_CHART = "CHART";

    /** 订阅目标：大屏 */
    public static final String TARGET_DASHBOARD = "DASHBOARD";

    /** 主键 */
    private Long id;

    /** 租户ID */
    private Long tenantId;

    /** 订阅名称（租户内唯一） */
    private String name;

    /** 订阅目标类型 */
    private String targetType;

    /** 图表ID（targetType=CHART） */
    private Long chartId;

    /** 大屏ID（targetType=DASHBOARD） */
    private Long dashboardId;

    /** 推送表达式（6 段 cron） */
    private String cron;

    /** 推送渠道 */
    private List<String> channels = new ArrayList<>();

    /** 接收人 */
    private List<BiSubscriptionRecipient> recipients = new ArrayList<>();

    /** 状态：1 启用 / 0 停用 */
    private int status = 1;

    /** 最近一次推送结果：NEVER / SUCCESS / FAILED */
    private String lastStatus = "NEVER";

    /** 最近一次失败原因（成功时清空） */
    private String lastError;

    /** 最近一次推送完成时间 */
    private LocalDateTime lastSendAt;

    /** 最近一次调度认领时间 */
    private LocalDateTime lastScheduleAt;

    /** 说明 */
    private String description;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;

    /**
     * 是否启用。
     *
     * @return 启用返回 {@code true}
     */
    public boolean isEnabled() {
        return status == 1;
    }

    /**
     * 是否图表订阅。
     *
     * @return 图表订阅返回 {@code true}
     */
    public boolean isChartTarget() {
        return TARGET_CHART.equalsIgnoreCase(targetType);
    }
}
