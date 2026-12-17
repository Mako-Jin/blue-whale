package com.bluewhale.auth.domain.event;

/**
 * 资源领域事件（资源注册/治理变更）：触发 auth 本实例快照刷新与跨实例广播。
 *
 * @param aggregateId 资源 ID（批量上报时可为 {@code null}）
 * @param changeType 变更类型
 * @author BlueWhale
 */
public record ResourceDomainEvent(Long aggregateId, AuthDomainEvent.ChangeType changeType)
        implements AuthDomainEvent {
}
