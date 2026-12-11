package com.bluewhale.bi.application.command;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

import java.util.List;

/**
 * 订阅新增 / 编辑命令。
 *
 * <p>{@code targetType=CHART} 时只填 {@code chartId}，{@code =DASHBOARD} 时只填
 * {@code dashboardId}；接收人按用户ID配置，站内信 / IM 直接可达，邮件 / 短信渠道
 * 由消息服务按用户档案补齐（缺失则该渠道跳过）。</p>
 *
 * @author BlueWhale
 */
@Data
public class SubscriptionSaveCommand {

    /** 订阅名称（租户内唯一） */
    @NotBlank(message = "订阅名称不能为空")
    @Size(max = 128, message = "订阅名称最多 128 个字符")
    private String name;

    /** 订阅目标类型：CHART / DASHBOARD */
    @Pattern(regexp = "^(?i)(CHART|DASHBOARD)$", message = "订阅目标取值为 CHART 或 DASHBOARD")
    private String targetType;

    /** 图表ID（targetType=CHART 必填） */
    private Long chartId;

    /** 大屏ID（targetType=DASHBOARD 必填） */
    private Long dashboardId;

    /** 推送表达式（6 段 cron） */
    @NotBlank(message = "推送表达式不能为空")
    @Size(max = 64, message = "推送表达式最多 64 个字符")
    private String cron;

    /** 推送渠道：INAPP / EMAIL / SMS / IM */
    @NotEmpty(message = "至少选择一个推送渠道")
    private List<String> channels;

    /** 接收人用户ID */
    @NotEmpty(message = "至少配置一个接收人")
    @Size(max = 100, message = "接收人最多 100 个")
    private List<Long> userIds;

    /** 状态：1 启用 / 0 停用 */
    private Integer status;

    /** 说明 */
    @Size(max = 500, message = "说明最多 500 个字符")
    private String description;
}
