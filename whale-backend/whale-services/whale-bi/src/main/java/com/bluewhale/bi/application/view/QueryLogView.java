package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 查询审计视图（不含 SQL 与参数原文）。
 *
 * @author BlueWhale
 */
@Data
public class QueryLogView {

    /** 主键 */
    private Long id;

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

    /** 渠道：ADMIN / EMBED / OPENAPI */
    private String channel;

    /** 耗时（毫秒） */
    private Long costMs;

    /** 返回行数 */
    private Integer rowCount;

    /** 参数摘要 */
    private String paramsDigest;

    /** 数据范围摘要 */
    private String scopeDigest;

    /** 调用方IP */
    private String clientIp;

    /** 用户代理 */
    private String userAgent;

    /** 是否匿名 */
    private boolean anonymous;

    /** 拦截原因（为空表示放行） */
    private String blockedReason;

    /** SQL 摘要 */
    private String sqlDigest;

    /** 创建时间 */
    private LocalDateTime createTime;
}
