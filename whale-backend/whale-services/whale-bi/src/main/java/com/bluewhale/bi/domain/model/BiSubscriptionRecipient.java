package com.bluewhale.bi.domain.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 订阅接收人。
 *
 * <p>按渠道取用对应字段：站内信 / IM 用 {@code userId}，邮件用 {@code email}，
 * 短信使用 {@code phone}；缺少对应字段的渠道由消息服务记为跳过。</p>
 *
 * @author BlueWhale
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class BiSubscriptionRecipient {

    /** 用户ID（站内信 / IM） */
    private Long userId;

    /** 邮箱（邮件） */
    private String email;

    /** 手机号（短信） */
    private String phone;
}
