package com.bluewhale.map.vo;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 供应商接入配置视图。
 *
 * @author BlueWhale
 */
@Data
public class MapProviderSettingVO {

    /** 供应商名 */
    private String provider;

    /** 是否已配置（Key 与基址齐全且启用） */
    private boolean configured;

    /** 脱敏 Key */
    private String keyMasked;

    /** Key 来源：DB / ENV / NONE */
    private String keySource;

    /** 接口基址 */
    private String baseUrl;

    /** 月度配额上限（0 表示不限） */
    private int monthlyQuota;

    /** 状态：1 启用 / 0 停用 */
    private int status;

    /** 配置版本 */
    private int version;

    /** 最后修改人用户ID */
    private Long updatedBy;

    /** 更新时间 */
    private LocalDateTime updateTime;

    /** 本月已用次数 */
    private int usedThisMonth;

    /** 本月上限（0 表示不限） */
    private int monthlyLimit;

    /** 本月剩余（上限为 0 时返回 -1） */
    private int monthlyRemaining;
}
