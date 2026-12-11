package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 分享 / 嵌入配置（对应 {@code bi_share}）。
 *
 * <p><b>默认失败关闭</b>：匿名嵌入必须同时满足「anonymous=1 + 域名白名单非空 +
 * 过期时间非空」三项，否则签发匿名链接直接拒绝。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiShare {

    /** 主键 */
    private Long id;

    /** 租户 ID（嵌入与开放通道无登录态，渲染时必须回填该租户） */
    private Long tenantId;

    /** 所属大屏 ID */
    private Long dashboardId;

    /** 分享编码（全局随机生成，用于嵌入 URL） */
    private String shareCode;

    /** 数据范围快照（JSON，票据签发时冻结） */
    private String scopeJson;

    /** 是否允许匿名嵌入：1 是 / 0 否 */
    private int anonymous;

    /** 允许嵌入的域名白名单（逗号分隔） */
    private String domainWhitelist;

    /** 过期时间（匿名嵌入必填） */
    private LocalDateTime expireAt;

    /** 状态：1 启用 / 0 已撤销 */
    private int status;

    /** 说明 */
    private String description;

    /** 行版本号（编辑保存乐观锁） */
    private long version;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
