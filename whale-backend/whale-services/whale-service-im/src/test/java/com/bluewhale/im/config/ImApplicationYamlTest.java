package com.bluewhale.im.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;

import java.io.IOException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/**
 * {@code application.yml} 装载回归：确认 Spring 启动期读配置不抛重复键。
 *
 * <p>2026-12-09 排查发现 {@code whale.im.ws} 被写了两次（握手参数一处在先、
 * 跨实例推送参数一处在后）。Spring Boot 的 YAML 装载器禁止重复键，重复时启动期
 * 直接抛 {@code found duplicate key}，服务连端口都不会监听——而 {@code mvn test}
 * 默认不加载该文件，构建一路绿灯。用例把「配置文件在本进程内可被 Spring 读入」
 * 钉成断言，重复键回来时红的会是它，而不是上线后的启动失败。</p>
 *
 * @author BlueWhale
 */
class ImApplicationYamlTest {

    /**
     * Spring 的 YAML 装载器能完整读入 application.yml，且 {@code whale.im.ws} 六个键都在。
     *
     * @throws IOException 资源读取失败
     */
    @Test
    @DisplayName("application.yml 无重复键，whale.im.ws 的握手与跨实例参数合并后齐全")
    void shouldLoadApplicationYaml() throws IOException {
        List<PropertySource<?>> sources = new YamlPropertySourceLoader()
                .load("application", new ClassPathResource("application.yml"));
        assertFalse(sources.isEmpty(), "application.yml 应能读入至少一个文档");
        PropertySource<?> yaml = sources.get(0);
        assertEquals("whale-service-im", yaml.getProperty("spring.application.name"));
        /* 握手三键（原第一段 ws） */
        assertNotNull(yaml.getProperty("whale.im.ws.allowed-origins"));
        assertNotNull(yaml.getProperty("whale.im.ws.ticket-ttl-seconds"));
        /* 跨实例推送三键（原第二段 ws） */
        assertNotNull(yaml.getProperty("whale.im.ws.relay-enabled"));
        assertNotNull(yaml.getProperty("whale.im.ws.route-ttl-seconds"));
        /* 两段重复过的两键：合并后只应保留一份 */
        assertNotNull(yaml.getProperty("whale.im.ws.heartbeat-seconds"));
        assertNotNull(yaml.getProperty("whale.im.ws.presence-ttl-seconds"));
    }
}
