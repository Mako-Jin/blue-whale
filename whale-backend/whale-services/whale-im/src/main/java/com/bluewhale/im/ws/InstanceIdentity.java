package com.bluewhale.im.ws;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 当前应用实例标识。
 *
 * <p>多实例部署时，WS 连接分散在不同实例，推送必须先判断「目标用户在哪个实例」。
 * 实例标识默认随机生成，K8s 部署建议通过 {@code WHALE_IM_INSTANCE_ID} 注入 Pod 名，
 * 便于在 Redis 路由键与频道名里直接定位实例。</p>
 *
 * @author BlueWhale
 */
@Component
public class InstanceIdentity {

    /** 跨实例推送频道前缀 */
    private static final String PUSH_CHANNEL_PREFIX = "whale:im:ws:push:";

    private final String instanceId;

    /**
     * 构造实例标识。
     *
     * @param instanceId 实例ID；未配置时随机生成
     */
    public InstanceIdentity(@Value("${whale.im.instance-id:${random.uuid}}") String instanceId) {
        this.instanceId = instanceId;
    }

    /**
     * 当前实例ID。
     *
     * @return 实例ID
     */
    public String instanceId() {
        return instanceId;
    }

    /**
     * 当前实例的定向推送频道。
     *
     * @return 频道名
     */
    public String selfPushChannel() {
        return pushChannel(instanceId);
    }

    /**
     * 指定实例的定向推送频道。
     *
     * @param targetInstance 目标实例ID
     * @return 频道名
     */
    public static String pushChannel(String targetInstance) {
        return PUSH_CHANNEL_PREFIX + targetInstance;
    }
}
