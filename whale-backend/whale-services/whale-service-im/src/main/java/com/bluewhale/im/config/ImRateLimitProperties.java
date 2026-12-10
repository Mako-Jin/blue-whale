package com.bluewhale.im.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * IM 业务限流配置。
 *
 * <p>限额只在 Redis 可用时生效；Redis 不可用按放行处理（限流是防刷手段，
 * 不能因为限流组件自身故障把正常发送链路拖死）。</p>
 *
 * @author BlueWhale
 */
@Data
@Component
@ConfigurationProperties(prefix = "whale.im.rate-limit")
public class ImRateLimitProperties {

    /** 单用户单会话每秒最多发送消息数 */
    private int messagePerConversationPerSecond = 10;

    /** 单用户全局每秒最多发送消息数 */
    private int messagePerUserPerSecond = 50;

    /** 单用户每天最多创建群聊数 */
    private int groupCreatePerDay = 20;
}
