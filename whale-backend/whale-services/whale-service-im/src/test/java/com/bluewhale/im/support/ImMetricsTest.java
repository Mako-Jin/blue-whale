package com.bluewhale.im.support;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/**
 * {@link ImMetrics} 单元测试：指标名称、标签与累计值。
 *
 * @author BlueWhale
 */
class ImMetricsTest {

    private final SimpleMeterRegistry registry = new SimpleMeterRegistry();

    private final ImMetrics metrics = new ImMetrics(registry);

    @Test
    @DisplayName("消息发送：成功/失败分别计数，耗时按内容类型记录")
    void shouldRecordMessageSend() {
        metrics.recordMessageSend("TEXT", true, 1_000_000L);
        metrics.recordMessageSend("TEXT", false, 2_000_000L);

        assertEquals(1.0, registry.get("im.message.send")
                .tag("type", "TEXT").tag("result", "success").counter().count());
        assertEquals(1.0, registry.get("im.message.send")
                .tag("type", "TEXT").tag("result", "error").counter().count());
        assertNotNull(registry.get("im.message.send.duration").tag("type", "TEXT").timer());
        assertEquals(2L, registry.get("im.message.send.duration").tag("type", "TEXT").timer().count());
    }

    @Test
    @DisplayName("内容类型为空时归入 UNKNOWN，不产生空标签")
    void shouldUseUnknownType() {
        metrics.recordMessageSend(null, true, 1L);

        assertEquals(1.0, registry.get("im.message.send")
                .tag("type", "UNKNOWN").tag("result", "success").counter().count());
    }

    @Test
    @DisplayName("机器人运行按状态分别累计")
    void shouldRecordAgentRunByStatus() {
        metrics.recordAgentRun("SUCCESS");
        metrics.recordAgentRun("SUCCESS");
        metrics.recordAgentRun("FAILED");

        assertEquals(2.0, registry.get("im.agent.run").tag("status", "SUCCESS").counter().count());
        assertEquals(1.0, registry.get("im.agent.run").tag("status", "FAILED").counter().count());
    }
}
