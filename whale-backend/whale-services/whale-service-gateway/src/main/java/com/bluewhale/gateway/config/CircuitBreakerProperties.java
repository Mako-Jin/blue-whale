package com.bluewhale.gateway.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 网关熔断降级配置属性（T4）。
 *
 * <p>{@code whale.gateway.circuit-breaker.*}：{@code enabled} 控制熔断降级是否生效；
 * {@code timeoutMillis} 为单次下游调用超时（毫秒，超时即视为失败并降级）；
 * {@code routeTimeoutMillis} 按路由 id 覆盖上面的超时，未配置的路由仍用全局值；
 * {@code failureRateThreshold} 为触发熔断的失败率阈值（百分比）；
 * {@code slidingWindowSize} 为统计失败率的滑动窗口大小（最近 N 次调用）；
 * {@code waitDurationInOpenStateMillis} 为熔断打开后的等待时长（毫秒，期满进入半开探测）；
 * {@code applyToRoutes} 为启用熔断的路由 id 列表，仅命中的路由参与熔断，其余路由直连放行。</p>
 *
 * <p><b>为什么需要按路由覆盖</b>：全局 3s 是按在线交互接口（登录、列表、上传签名）定的，
 * 而审计库的 {@code audit_log} 查询带 {@code COUNT(*)} 且首查命中冷缓冲池，实测冷态约 4.1s
 * （2026-11-19 M1 压测）。用同一阈值会把「慢但可用」判成失败，连续几次就能把
 * {@code whale-ops-audit} 熔断打开，进而让整条审计查询链路 503。按路由放宽是显式、可审、
 * 有界的修正；不做「启动预热」是因为预热要往审计库打合成查询，数据相关且难判定是否真的热了。</p>
 *
 * @author BlueWhale
 */
@Data
@Component
@ConfigurationProperties(prefix = "whale.gateway.circuit-breaker")
public class CircuitBreakerProperties {

    /** 是否启用熔断降级，默认开启；关闭后所有路由直连放行 */
    private boolean enabled = true;

    /** 单次下游调用超时（毫秒），超时按失败计入熔断统计并降级，默认 3000 */
    private int timeoutMillis = 3000;

    /**
     * 按路由覆盖的单次下游调用超时（毫秒），键为路由 id；未命中的路由使用 {@link #timeoutMillis}。
     *
     * <p>典型用途：审计库查询首查含 {@code COUNT(*)} 与冷缓冲池，冷态耗时约为在线交互接口的数倍，
     * 需要比全局阈值更宽松的上限，否则会把「慢但健康」误判成下游不可用。</p>
     */
    private Map<String, Integer> routeTimeoutMillis = new LinkedHashMap<>();

    /** 滑动窗口内失败率达到该百分比即打开熔断，默认 50 */
    private int failureRateThreshold = 50;

    /** 失败率统计的滑动窗口大小（最近 N 次调用），默认 20 */
    private int slidingWindowSize = 20;

    /** 熔断打开后的等待时长（毫秒），期满后放行一次半开探测，默认 10000 */
    private int waitDurationInOpenStateMillis = 10000;

    /**
     * whale-alert 内网基址（如 {@code http://bw-alert:9103}）；熔断打开/恢复时上报告警记录。
     * 留空表示不上报（告警旁路，不影响熔断主流程），容器编排中默认指向 bw-alert。
     */
    private String alertBaseUrl = "";

    /**
     * 内网令牌（对应服务侧 {@code WHALE_INTERNAL_TOKEN}），随告警请求以 {@code X-Internal-Token} 发送。
     *
     * <p>与 {@code whale.gateway.access-list.internal-token}、{@code whale.gateway.route-override.internal-token}
     * 统一来自配置项而非直接读进程环境变量：运维只在 Nacos 配置令牌而未设置环境变量时，
     * 告警上报不应静默丢掉令牌头。</p>
     */
    private String internalToken = "";

    /** 启用熔断降级的路由 id 列表，默认覆盖认证/任务/文件/审计四类关键路由 */
    private List<String> applyToRoutes = new ArrayList<>(List.of("whale-service-auth", "whale-service-job",
            "whale-service-file", "whale-ops-audit"));

    /**
     * 解析路由实际生效的单次调用超时。
     *
     * <p>优先级：路由级覆盖 &gt; 全局 {@link #timeoutMillis}。覆盖值为 {@code null} 或非正数时
     * 视为误配并回落到全局值，避免 {@code Duration.ofMillis(0)} 造成「所有调用立即超时」，
     * 那会把一次配置笔误放大成整条路由被熔断。返回值恒 &ge; 1 毫秒。</p>
     *
     * @param routeId 当前请求命中的路由 id，允许为 {@code null}
     * @return 生效的超时毫秒数（&ge; 1）
     */
    public int resolveTimeoutMillis(String routeId) {
        Integer override = routeId == null || routeTimeoutMillis == null ? null : routeTimeoutMillis.get(routeId);
        int effective = override != null && override > 0 ? override : timeoutMillis;
        return Math.max(1, effective);
    }
}
