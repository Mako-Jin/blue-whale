package com.bluewhale.map.vo;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 调用方 IP 白名单视图。
 *
 * @author BlueWhale
 */
@Data
public class MapAccessSettingVO {

    /** IP/CIDR 白名单文本 */
    private String ipWhitelist;

    /** 生效规则数（空文本为 0，表示不限制） */
    private int ruleCount;

    /** 最后修改人用户ID */
    private Long updatedBy;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
