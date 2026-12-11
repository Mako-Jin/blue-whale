package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 查询审计日志（对应表 {@code bi_query_log}）。
 *
 * <p><b>只存摘要不存原文</b>：SQL 与参数只保留 SHA-256 摘要，避免审计表本身成为
 * 数据泄露面；被拦截的请求同样落库，{@code blockedReason} 非空。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiQueryLog {

    /** 主键 */
    private Long id;

    /** 租户ID */
    private Long tenantId;

    /** 用户ID（匿名访问为空） */
    private Long userId;

    /** 大屏ID */
    private Long dashboardId;

    /** 图表ID */
    private Long chartId;

    /** 数据集ID */
    private Long datasetId;

    /** 分享编码（嵌入渠道） */
    private String shareCode;

    /** 渠道：ADMIN / EMBED / OPENAPI */
    private QueryChannel channel = QueryChannel.ADMIN;

    /** 耗时（毫秒） */
    private Long costMs;

    /** 返回行数 */
    private Integer rowCount;

    /** 参数摘要（SHA-256） */
    private String paramsDigest;

    /** 数据范围摘要（SHA-256） */
    private String scopeDigest;

    /** 调用方IP */
    private String clientIp;

    /** 用户代理 */
    private String userAgent;

    /** 是否匿名访问 */
    private boolean anonymous;

    /** 拦截原因（为空表示放行） */
    private String blockedReason;

    /** SQL 摘要（SHA-256） */
    private String sqlDigest;

    /** 创建时间 */
    private LocalDateTime createTime;
}
