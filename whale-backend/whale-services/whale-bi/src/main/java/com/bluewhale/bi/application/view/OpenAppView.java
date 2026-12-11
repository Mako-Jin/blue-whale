package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 开放应用视图（AppSecret 只写不读）。
 *
 * @author BlueWhale
 */
@Data
public class OpenAppView {

    /** 主键 */
    private Long id;

    /** AppKey */
    private String appKey;

    /** 应用名称 */
    private String appName;

    /** 最大数据范围 */
    private String maxScope;

    /** 数据集白名单 */
    private String datasetWhitelist;

    /** 限流（次/分钟） */
    private int rateLimit;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 说明 */
    private String description;

    /** 行版本号 */
    private long version;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
