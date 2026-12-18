package com.bluewhale.auth.infrastructure.security;

import com.bluewhale.auth.domain.event.AbacPolicyDomainEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.UUID;

/**
 * 数据策略变更广播（ABAC-M1）：策略落库事务提交后向 {@code auth:abac-policy:refresh} 发布刷新消息。
 *
 * <p>业务服务侧 {@code AbacSnapshotHolder} 订阅同一主题并重新拉取本服务策略快照；Redisson
 * 不可用时静默跳过（各服务仍有定时刷新兜底），不阻塞管理端操作。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AbacPolicyBroadcaster {

    /** 跨实例刷新广播主题（与 starter 侧 AbacSnapshotHolder 保持一致） */
    public static final String TOPIC_NAME = "auth:abac-policy:refresh";

    /** 广播消息前缀（v1|REFRESH|{instanceId}） */
    private static final String MESSAGE_PREFIX = "v1|REFRESH|";

    private final ObjectProvider<RedissonClient> redissonProvider;

    private final String instanceId = UUID.randomUUID().toString().replace("-", "");

    /**
     * 策略变更（事务提交后）广播刷新消息（尽力而为）
     *
     * @param event 数据策略领域事件
     */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onPolicyChanged(AbacPolicyDomainEvent event) {
        RedissonClient client = redissonProvider.getIfAvailable();
        if (client == null) {
            return;
        }
        try {
            client.getTopic(TOPIC_NAME).publish(MESSAGE_PREFIX + instanceId);
        } catch (RuntimeException e) {
            log.debug("数据策略刷新广播失败: {}", e.getMessage());
        }
    }
}
