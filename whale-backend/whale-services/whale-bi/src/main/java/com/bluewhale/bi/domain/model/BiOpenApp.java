package com.bluewhale.bi.domain.model;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * BI 开放 API 应用（对应 {@code bi_open_app}）。
 *
 * <p>AppKey 绑定租户与最大数据范围，调用方不得在请求体自报 tenantId / userId；
 * AppSecret 只以密文落库，创建与轮换时明文仅返回一次。</p>
 *
 * @author BlueWhale
 */
@Data
public class BiOpenApp {

    /** 主键 */
    private Long id;

    /** 绑定租户 ID */
    private Long tenantId;

    /** AppKey */
    private String appKey;

    /** 应用名称 */
    private String appName;

    /** AppSecret 密文（只写不读） */
    private String secretCipher;

    /** 最大数据范围：TENANT / ALL */
    private String maxScope;

    /** 数据集白名单（逗号分隔，为空表示不限制） */
    private String datasetWhitelist;

    /** 限流（次/分钟） */
    private int rateLimit;

    /** 状态：1 启用 / 0 停用 */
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
