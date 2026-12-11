package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 分享配置视图。
 *
 * @author BlueWhale
 */
@Data
public class ShareView {

    /** 主键 */
    private Long id;

    /** 大屏主键 */
    private Long dashboardId;

    /** 大屏编码 */
    private String dashboardCode;

    /** 大屏名称 */
    private String dashboardName;

    /** 分享编码 */
    private String shareCode;

    /** 数据范围快照 */
    private String scopeJson;

    /** 是否允许匿名嵌入 */
    private boolean anonymous;

    /** 域名白名单 */
    private String domainWhitelist;

    /** 过期时间 */
    private LocalDateTime expireAt;

    /** 匿名三项是否齐全（anonymous + 域名白名单 + 过期时间） */
    private boolean anonymousReady;

    /** 状态：1 启用 / 0 已撤销 */
    private int status;

    /** 说明 */
    private String description;

    /** 行版本号 */
    private long version;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
