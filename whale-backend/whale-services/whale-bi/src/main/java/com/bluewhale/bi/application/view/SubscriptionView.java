package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 订阅视图（与前端契约字段一致）。
 *
 * @author BlueWhale
 */
@Data
public class SubscriptionView {

    /** 主键 */
    private Long id;

    /** 订阅名称 */
    private String name;

    /** 目标类型：CHART / DASHBOARD */
    private String targetType;

    /** 图表ID */
    private Long chartId;

    /** 图表名称（目标已删除时为空） */
    private String chartName;

    /** 大屏ID */
    private Long dashboardId;

    /** 大屏名称（目标已删除时为空） */
    private String dashboardName;

    /** 推送表达式 */
    private String cron;

    /** 推送渠道 */
    private List<String> channels;

    /** 接收人用户ID */
    private List<Long> userIds;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 最近一次推送结果：NEVER / SUCCESS / FAILED */
    private String lastStatus;

    /** 最近一次失败原因 */
    private String lastError;

    /** 最近一次推送完成时间 */
    private LocalDateTime lastSendAt;

    /** 说明 */
    private String description;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
