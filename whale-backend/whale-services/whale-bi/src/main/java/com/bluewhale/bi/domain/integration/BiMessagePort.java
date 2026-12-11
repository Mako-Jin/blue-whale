package com.bluewhale.bi.domain.integration;

import java.util.List;

/**
 * whale-message 内网发送端口。
 *
 * <p>只负责把「已经决定要发」的消息交给消息服务：BI 不做渠道重试，
 * 幂等由 {@code (tenantId, idempotencyKey)} 在消息服务侧收敛。</p>
 *
 * @author BlueWhale
 */
public interface BiMessagePort {

    /**
     * 是否已配置消息服务地址（未配置时功能失败关闭）。
     *
     * @return 可用返回 {@code true}
     */
    boolean enabled();

    /**
     * 发送一条消息。
     *
     * @param tenantId 租户ID
     * @param bizType 业务类型
     * @param bizId 业务标识
     * @param idempotencyKey 幂等键
     * @param title 标题
     * @param content 正文
     * @param channels 渠道（INAPP / EMAIL / SMS / IM）
     * @param userIds 接收人用户ID
     * @return 消息服务返回的消息ID（缺失时为空串）
     */
    String send(Long tenantId, String bizType, String bizId, String idempotencyKey,
                String title, String content, List<String> channels, List<Long> userIds);
}
