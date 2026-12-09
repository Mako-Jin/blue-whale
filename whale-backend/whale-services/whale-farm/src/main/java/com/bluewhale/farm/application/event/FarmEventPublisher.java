package com.bluewhale.farm.application.event;

/**
 * 农场状态变更事件发布端口。
 *
 * <p>应用层只负责声明"某个用户的农场版本变了"，具体推送到哪里
 * （SSE / WebSocket / 消息队列）由接口层实现决定，避免应用层依赖 Web 技术。</p>
 *
 * @author BlueWhale
 */
public interface FarmEventPublisher {

    /**
     * 发布某个用户的农场状态变更。
     *
     * @param userId 用户 ID
     * @param stateVersion 变更后的聚合版本号
     */
    void publish(Long userId, long stateVersion);
}
