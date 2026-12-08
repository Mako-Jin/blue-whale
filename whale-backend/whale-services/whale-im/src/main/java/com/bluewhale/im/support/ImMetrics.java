package com.bluewhale.im.support;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * IM 业务指标门面。
 *
 * <p>指标面向运维视角（发送量/失败率/P99/机器人状态分布），与
 * {@code ImOverviewStatsService} 的业务统计互补：前者回答"服务是否健康"，
 * 后者回答"业务是否活跃"。</p>
 *
 * <p>计量器按标签组合缓存，避免每次发送都走一次注册表查找。</p>
 *
 * @author BlueWhale
 */
@Component
@RequiredArgsConstructor
public class ImMetrics {

    /** 内容类型缺省标签 */
    private static final String UNKNOWN = "UNKNOWN";

    /** 成功标签 */
    private static final String RESULT_SUCCESS = "success";

    /** 失败标签 */
    private static final String RESULT_ERROR = "error";

    private final MeterRegistry registry;

    /** 发送计数：type + result */
    private final Map<String, Counter> sendCounters = new ConcurrentHashMap<>();

    /** 发送耗时：type */
    private final Map<String, Timer> sendTimers = new ConcurrentHashMap<>();

    /** 机器人运行计数：status */
    private final Map<String, Counter> agentRunCounters = new ConcurrentHashMap<>();

    /**
     * 记录一次消息发送。
     *
     * @param contentType 内容类型（可空）
     * @param success     是否成功
     * @param durationNanos 耗时（纳秒）
     */
    public void recordMessageSend(String contentType, boolean success, long durationNanos) {
        String type = contentType == null ? UNKNOWN : contentType;
        String result = success ? RESULT_SUCCESS : RESULT_ERROR;
        sendCounters.computeIfAbsent(type + "|" + result, key -> Counter.builder("im.message.send")
                .tag("type", type)
                .tag("result", result)
                .register(registry)).increment();
        sendTimers.computeIfAbsent(type, key -> Timer.builder("im.message.send.duration")
                .tag("type", type)
                .register(registry)).record(durationNanos, TimeUnit.NANOSECONDS);
    }

    /**
     * 记录一次机器人运行状态。
     *
     * @param status 运行状态（RUNNING / WAITING_CONFIRM / SUCCESS / FAILED）
     */
    public void recordAgentRun(String status) {
        String value = status == null ? UNKNOWN : status;
        agentRunCounters.computeIfAbsent(value, key -> Counter.builder("im.agent.run")
                .tag("status", value)
                .register(registry)).increment();
    }
}
