package com.bluewhale.im.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * IM 机器人配置：{@code whale.im.bots[]}。
 *
 * <p>列表首项为默认机器人（无 {@code botId} 或 {@code botId=default} 时使用）。
 * 机器人账号不落 {@code bluewhale_auth}，以这里的逻辑用户ID作为会话成员与消息发送者。</p>
 *
 * @author BlueWhale
 */
@Data
@Component
@ConfigurationProperties(prefix = "whale.im")
public class ImBotsProperties {

    /** 机器人列表（首项为默认机器人） */
    private List<Bot> bots = new ArrayList<>();

    /**
     * 单个机器人定义。
     */
    @Data
    public static class Bot {

        /** 机器人标识（接口路径与幂等键使用，默认 default） */
        private String id;

        /** 机器人展示名（会话标题与群内 @ 识别） */
        private String name;

        /** 机器人逻辑用户ID */
        private Long userId;

        /** 默认智能体场景 */
        private String scenario;
    }
}
