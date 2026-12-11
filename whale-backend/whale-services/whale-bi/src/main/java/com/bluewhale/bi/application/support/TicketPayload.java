package com.bluewhale.bi.application.support;

import lombok.Data;

/**
 * 嵌入票据载荷（Redis {@code whale:bi:ticket:{uuid}} 的 JSON 值）。
 *
 * <p>绑定 {@code dashboardId + dashboardCode + tenantId + userId + 范围快照 + audience}，
 * 票据只允许用于 {@code audience} 指定的大屏渲染，不得调管理接口。</p>
 *
 * @author BlueWhale
 */
@Data
public class TicketPayload {

    /** 大屏主键 */
    private Long dashboardId;

    /** 大屏编码 */
    private String dashboardCode;

    /** 租户 */
    private Long tenantId;

    /** 用户（匿名嵌入为空） */
    private Long userId;

    /** 数据范围快照（M0 仅 TENANT/ALL） */
    private String scopeType;

    /** 受众：dashboard:{id} */
    private String audience;

    /** 是否匿名（登录换票为 false） */
    private boolean anonymous;

    /** 来源分享编码 */
    private String shareCode;

    /** 签发时间（毫秒） */
    private long issuedAt;
}
