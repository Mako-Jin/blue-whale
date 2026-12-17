package com.bluewhale.common.security.resource;

import com.bluewhale.common.internaltoken.InternalTokenSupport;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.ObjectMapper;

import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 服务启动接口资源上报器（P3 / B0）：把本服务全部接口资源清单异步上报给 whale-service-auth。
 *
 * <p><b>定位</b>：上报只用于清单对账（auth 侧只刷新 {@code last_seen_*}、不删行、不改治理状态），
 * 资源真源仍是 Flyway 里的构建期清单种子。因此这里是「尽力而为」：启动即返回、守护线程异步执行、
 * 超时短、指数退避有限次重试，最终失败只记 WARN，绝不阻塞或拖慢服务启动。</p>
 *
 * <p>请求经 {@link InternalTokenSupport} 构造的客户端发出（自动带内网令牌与租户头）；
 * 上报内容是「服务名 + 实例 + 版本 + 清单校验和 + 资源列表」。</p>
 *
 * @author BlueWhale
 */
@Slf4j
public class ResourceReporter implements ApplicationRunner {

    /** 上报失败/成功的日志前缀 */
    private static final String LOG_TAG = "[ResourceReporter]";

    private final ResourceReporterProperties properties;
    private final ResourceInventoryCollector collector;
    private final Environment environment;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final AtomicBoolean triggered = new AtomicBoolean(false);
    private volatile ExecutorService executor;

    /**
     * 构造上报器（自建带内网令牌、带超时的 RestClient）
     *
     * @param properties 上报配置
     * @param collector 清单采集器
     * @param environment 环境（读取版本号等）
     * @param objectMapper Jackson 序列化器
     */
    public ResourceReporter(ResourceReporterProperties properties, ResourceInventoryCollector collector,
                            Environment environment, ObjectMapper objectMapper) {
        this(properties, collector, environment, objectMapper, buildRestClient(properties));
    }

    /**
     * 构造上报器（可注入 RestClient，供单测替换）
     *
     * @param properties 上报配置
     * @param collector 清单采集器
     * @param environment 环境
     * @param objectMapper Jackson 序列化器
     * @param restClient 出站客户端
     */
    ResourceReporter(ResourceReporterProperties properties, ResourceInventoryCollector collector,
                     Environment environment, ObjectMapper objectMapper, RestClient restClient) {
        this.properties = properties;
        this.collector = collector;
        this.environment = environment;
        this.objectMapper = objectMapper;
        this.restClient = restClient;
    }

    /**
     * 构造带内网令牌与超时的出站客户端
     *
     * @param properties 上报配置
     * @return RestClient
     */
    private static RestClient buildRestClient(ResourceReporterProperties properties) {
        Duration timeout = Duration.ofMillis(properties.getTimeoutMillis());
        HttpClient httpClient = HttpClient.newBuilder().connectTimeout(timeout).build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(timeout);
        return InternalTokenSupport.builder()
                .baseUrl(properties.getUrl())
                .requestFactory(requestFactory)
                .build();
    }

    /**
     * 启动后异步触发上报：只提交任务立即返回，不阻塞启动
     *
     * @param args 启动参数
     */
    @Override
    public void run(ApplicationArguments args) {
        if (!properties.isEnabled() || !triggered.compareAndSet(false, true)) {
            return;
        }
        executor = Executors.newSingleThreadExecutor(runnable -> {
            Thread thread = new Thread(runnable, "resource-reporter");
            thread.setDaemon(true);
            return thread;
        });
        executor.submit(this::reportWithRetry);
    }

    /**
     * 执行上报（含指数退避重试）：永不抛出异常
     *
     * @return 任一次尝试成功返回 {@code true}
     */
    boolean reportWithRetry() {
        try {
            List<ResourceReportItem> resources = collector.collect();
            if (resources.isEmpty()) {
                log.debug("{} 本服务未采集到接口资源，跳过上报", LOG_TAG);
                return false;
            }
            String serviceName = environment.getProperty("spring.application.name", "");
            if (!StringUtils.hasText(serviceName)) {
                log.warn("{} 缺少 spring.application.name，跳过上报", LOG_TAG);
                return false;
            }
            String body = objectMapper.writeValueAsString(new ReportPayload(
                    serviceName.trim(), instanceId(), appVersion(), checksum(resources), resources));
            int maxAttempts = Math.max(1, properties.getMaxAttempts());
            long backoff = Math.max(0L, properties.getInitialBackoffMillis());
            for (int attempt = 1; attempt <= maxAttempts; attempt++) {
                if (postOnce(body)) {
                    log.info("{} 资源清单上报成功: service={}, count={}", LOG_TAG, serviceName, resources.size());
                    return true;
                }
                if (attempt < maxAttempts) {
                    sleepQuietly(backoff);
                    backoff = backoff * 2;
                }
            }
            log.warn("{} 资源清单上报失败（已重试 {} 次），不影响启动；资源真源为 Flyway 清单种子: service={}",
                    LOG_TAG, maxAttempts, serviceName);
        } catch (Exception e) {
            log.warn("{} 资源清单上报异常（忽略）: {}", LOG_TAG, e.getMessage());
        }
        return false;
    }

    /**
     * 发送一次上报
     *
     * @param body JSON 请求体
     * @return 收到 2xx 返回 {@code true}
     */
    private boolean postOnce(String body) {
        try {
            ResponseEntity<Void> response = restClient.post()
                    .uri(properties.getReportPath())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .toBodilessEntity();
            return response.getStatusCode().is2xxSuccessful();
        } catch (Exception e) {
            log.debug("{} 单次上报失败: {}", LOG_TAG, e.getMessage());
            return false;
        }
    }

    /**
     * 休眠（被中断时恢复中断标记并直接返回）
     *
     * @param millis 毫秒
     */
    private void sleepQuietly(long millis) {
        if (millis <= 0) {
            return;
        }
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /**
     * 计算清单校验和（按资源键 + 方法 + 路径排序后 SHA-256）
     *
     * @param resources 资源列表
     * @return 十六进制校验和
     */
    private String checksum(List<ResourceReportItem> resources) {
        StringBuilder builder = new StringBuilder();
        for (ResourceReportItem item : resources) {
            builder.append(item.resourceKey()).append('\n');
        }
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(builder.toString().getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            return "";
        }
    }

    /**
     * 实例标识（进程级随机串，用于区分滚动发布的多实例）
     *
     * @return 实例标识
     */
    private String instanceId() {
        String configured = environment.getProperty("whale.instance-id", "");
        return StringUtils.hasText(configured) ? configured : UUID.randomUUID().toString();
    }

    /**
     * 应用版本（可配、其次包实现版本）
     *
     * @return 版本号
     */
    private String appVersion() {
        String configured = environment.getProperty("whale.resource.report.app-version",
                environment.getProperty("info.app.version", ""));
        if (StringUtils.hasText(configured)) {
            return configured;
        }
        Package pkg = ResourceReporter.class.getPackage();
        String version = pkg == null ? null : pkg.getImplementationVersion();
        return version == null ? "" : version;
    }

    /**
     * 关闭时停止后台线程（不等待未完成任务）
     */
    @PreDestroy
    public void shutdown() {
        ExecutorService current = executor;
        if (current != null) {
            current.shutdownNow();
        }
    }

    /**
     * 上报请求体（字段名与 auth 侧 DTO 对齐）
     *
     * @param serviceName 服务名
     * @param instanceId 实例标识
     * @param appVersion 应用版本
     * @param checksum 清单校验和
     * @param resources 资源列表
     */
    public record ReportPayload(String serviceName, String instanceId, String appVersion, String checksum,
                                List<ResourceReportItem> resources) {
    }
}
