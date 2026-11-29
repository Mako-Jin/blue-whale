package com.bluewhale.common.audit.support;

import com.bluewhale.common.audit.entity.AuditLogRecord;
import com.bluewhale.common.audit.properties.AuditLogForwardProperties;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 审计转发失败指标单测。
 *
 * <p>关注的不是「转发能不能成功」（那是集成测的事），而是<b>失败时有没有留下可告警的痕迹</b>：
 * 审计服务不在线时只写一行 WARN，集中审计会悄悄缺记录，运维不翻日志根本发现不了。
 * 这里用不可达地址（127.0.0.1:1）稳定制造失败，断言 {@code result=fallback} 计数器 +1。</p>
 *
 * @author BlueWhale
 */
class AuditLogForwarderMetricsTest {

    /** 不可达地址：本机 1 端口没有任何监听，连接会被立刻拒绝 */
    private static final String UNREACHABLE_URL = "http://127.0.0.1:1";

    private static AuditLogRecord record() {
        AuditLogRecord record = new AuditLogRecord();
        record.setTraceId("trace-metrics-test");
        record.setOperation("单元测试操作");
        record.setModule("whale-test");
        return record;
    }

    @Test
    void shouldCountFallbackWhenTargetUnreachable() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        AuditLogForwarder forwarder = new AuditLogForwarder(properties(), JsonMapper.builder().build(), registry);

        boolean forwarded = forwarder.forward(record());

        assertThat(forwarded).isFalse();
        assertThat(fallbackCount(registry)).isEqualTo(1.0d);
        assertThat(successCount(registry)).isZero();
    }

    @Test
    void shouldAccumulateFallbackPerRecord() {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        AuditLogForwarder forwarder = new AuditLogForwarder(properties(), JsonMapper.builder().build(), registry);

        forwarder.forward(record());
        forwarder.forward(record());
        forwarder.forward(record());

        assertThat(fallbackCount(registry)).isEqualTo(3.0d);
    }

    @Test
    void shouldWorkWithoutMeterRegistry() {
        // 未引入 micrometer 的环境（精简装配）仍要能构造并正常返回 false，不允许 NPE
        AuditLogForwarder forwarder = new AuditLogForwarder(properties(), JsonMapper.builder().build());

        assertThat(forwarder.forward(record())).isFalse();
    }

    private static AuditLogForwardProperties properties() {
        AuditLogForwardProperties properties = new AuditLogForwardProperties();
        properties.setEnabled(true);
        properties.setUrl(UNREACHABLE_URL);
        properties.setTimeoutMillis(200);
        return properties;
    }

    private static double fallbackCount(SimpleMeterRegistry registry) {
        Counter counter = registry.find(AuditLogForwarder.METRIC_NAME).tag("result", "fallback").counter();
        return counter == null ? 0d : counter.count();
    }

    private static double successCount(SimpleMeterRegistry registry) {
        Counter counter = registry.find(AuditLogForwarder.METRIC_NAME).tag("result", "success").counter();
        return counter == null ? 0d : counter.count();
    }
}
