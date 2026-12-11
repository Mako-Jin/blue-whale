package com.bluewhale.bi.application.view;

import lombok.Data;

/**
 * 开放应用密钥视图（AppSecret 明文只在此响应出现一次）。
 *
 * @author BlueWhale
 */
@Data
public class OpenAppSecretView {

    /** 主键 */
    private Long id;

    /** 应用名称 */
    private String appName;

    /** AppKey */
    private String appKey;

    /** AppSecret 明文（仅创建/轮换时返回，立即保存） */
    private String appSecret;
}
