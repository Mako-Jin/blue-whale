package com.bluewhale.bi.application.support;

import com.bluewhale.bi.domain.model.QueryChannel;
import lombok.Data;

import java.util.List;

/**
 * 查询审计条目（应用层内部传递对象）。
 *
 * <p>只携带「可摘要化」的原始入参，落库前由审计服务统一转成 SHA-256 摘要；
 * 因此本对象不会进入日志输出，避免裸 SQL/裸参数外泄。</p>
 *
 * @author BlueWhale
 */
@Data
public class QueryAuditEntry {

    /** 租户ID（必填，审计落库前置条件） */
    private Long tenantId;

    /** 用户ID */
    private Long userId;

    /** 大屏ID */
    private Long dashboardId;

    /** 图表ID */
    private Long chartId;

    /** 数据集ID */
    private Long datasetId;

    /** 分享编码 */
    private String shareCode;

    /** 渠道 */
    private QueryChannel channel = QueryChannel.ADMIN;

    /** 调用方IP */
    private String clientIp;

    /** 用户代理 */
    private String userAgent;

    /** 是否匿名 */
    private boolean anonymous;

    /** 原始 SQL（只用于摘要） */
    private String sql;

    /** 原始绑定参数（只用于摘要） */
    private List<Object> params;

    /** 数据范围类型 */
    private String scopeType;

    /** 数据范围摘要键（用户/部门条件，不落原文） */
    private String scopeKey;

    /** 返回行数 */
    private Integer rowCount;

    /** 耗时（毫秒） */
    private Long costMs;

    /**
     * 按渠道创建审计条目。
     *
     * @param channel 渠道
     * @return 审计条目
     */
    public static QueryAuditEntry of(QueryChannel channel) {
        QueryAuditEntry entry = new QueryAuditEntry();
        entry.setChannel(channel == null ? QueryChannel.ADMIN : channel);
        return entry;
    }
}
