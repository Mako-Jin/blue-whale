package com.bluewhale.bi.application.view;

import lombok.Data;

import java.time.LocalDateTime;

/**
 * 匿名嵌入链接视图。
 *
 * @author BlueWhale
 */
@Data
public class ShareLinkView {

    /** 带 ts + nonce + sign 的匿名嵌入地址 */
    private String embedUrl;

    /** 分享过期时间（匿名链接最晚可用到该时刻） */
    private LocalDateTime expireAt;

    /** 签名时间窗（秒）：超过该时长需重新生成链接 */
    private long validSeconds;
}
