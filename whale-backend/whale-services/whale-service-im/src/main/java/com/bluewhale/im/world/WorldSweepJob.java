package com.bluewhale.im.world;

import com.bluewhale.common.jobschedule.ScheduledJob;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * 世界频道超时清理兜底任务。
 *
 * <p><b>为什么需要兜底</b>：{@code sweepStale} 原先只在 {@code world.join} / {@code world.ping}
 * 里顺带触发，一旦某个场景所有玩家都掉线（不再有帧进来），就没有任何人推动清理，
 * 玩家表与场景状态会一直残留到进程重启。本任务每 30 秒遍历全部场景主动扫一遍，
 * 与「有帧时顺带扫」互补：前者保底，后者低延迟。</p>
 *
 * <p>任务通过 {@link ScheduledJob} 声明：默认进程内 cron（等价 {@code @Scheduled}），
 * 配置 {@code whale.schedule.local-enabled=false} 后改由调度中心触发。</p>
 *
 * @author BlueWhale
 */
@Slf4j
@Component
public class WorldSweepJob {

    private final WorldChannelService channelService;

    private final WorldSessionRegistry registry;

    private final boolean enabled;

    /**
     * 构造清理任务。
     *
     * @param channelService 世界频道服务
     * @param registry       世界频道会话注册表（负责把退场帧发给仍在线的人）
     * @param enabled        是否启用（关闭后任务空转返回 skipped）
     */
    public WorldSweepJob(WorldChannelService channelService, WorldSessionRegistry registry,
                         @Value("${whale.im.world.sweep-enabled:true}") boolean enabled) {
        this.channelService = channelService;
        this.registry = registry;
        this.enabled = enabled;
    }

    /**
     * 遍历全部场景摘除超时玩家。
     *
     * @return 执行摘要（场景数与被清理的场景数）
     */
    @ScheduledJob(code = "im.world.sweep",
            cron = "${whale.im.world.sweep-cron:0/30 * * * * ?}",
            timeoutSeconds = 60)
    public String sweep() {
        if (!enabled) {
            return "skipped: world sweep disabled";
        }
        List<String> scenes = channelService.sceneKeys();
        int swept = 0;
        for (String sceneKey : scenes) {
            WorldChannelService.Broadcast stale = channelService.sweepStale(sceneKey);
            if (stale == null) {
                continue;
            }
            registry.send(stale.recipients(), stale.frame());
            swept++;
        }
        if (swept > 0) {
            log.info("世界频道定时清理：scenes={}, swept={}", scenes.size(), swept);
        }
        return "scenes=" + scenes.size() + ", swept=" + swept;
    }
}
