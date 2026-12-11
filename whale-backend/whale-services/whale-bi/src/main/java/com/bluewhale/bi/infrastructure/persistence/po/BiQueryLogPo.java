package com.bluewhale.bi.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import com.bluewhale.common.entity.BaseEntity;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * BI 查询审计实体，对应表 {@code bi_query_log}。
 *
 * @author BlueWhale
 */
@Data
@EqualsAndHashCode(callSuper = true)
@TableName("bi_query_log")
public class BiQueryLogPo extends BaseEntity {

    private static final long serialVersionUID = 1L;

    /** 租户ID */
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

    /** 是否匿名访问：1是/0否 */
    private Integer anonymous;

    /** 拦截原因 */
    private String blockedReason;

    /** SQL 摘要 */
    private String sqlDigest;
}
