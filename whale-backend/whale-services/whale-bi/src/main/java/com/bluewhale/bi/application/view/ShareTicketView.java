package com.bluewhale.bi.application.view;

import lombok.Data;

/**
 * 嵌入票据视图。
 *
 * @author BlueWhale
 */
@Data
public class ShareTicketView {

    /** 一次性票据 */
    private String ticket;

    /** 嵌入地址（已带 ticket 查询参数） */
    private String embedUrl;

    /** 有效期（秒） */
    private long expiresIn;

    /** 受众（dashboard:{id}，票据只允许用于该大屏渲染） */
    private String audience;
}
