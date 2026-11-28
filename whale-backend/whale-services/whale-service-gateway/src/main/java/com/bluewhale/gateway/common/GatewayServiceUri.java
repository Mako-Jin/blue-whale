package com.bluewhale.gateway.common;

import lombok.extern.slf4j.Slf4j;

/**
 * 服务间内部调用地址的归一化。
 *
 * <p><b>为什么需要归一化</b>：网关对 auth 的内部调用（远程白名单、远程黑名单、路由覆盖层、
 * 权限码回落 {@code /auth/v1/me}、JWKS）走的是 {@code WebClient}，而非网关自己的路由转发。
 * 这一路仍靠 {@code @LoadBalanced WebClient.Builder} 挂载的负载均衡过滤器解析服务名，但
 * Spring Cloud 2025.x（Spring Boot 4）起该过滤器只认「host 位置是服务名的 http 地址」，
 * 不再识别 {@code lb} 协议：{@code lb://<serviceId>} 会原样交给 HTTP 连接器并抛
 * {@code Invalid scheme [lb]}。因为拉取失败按「保留上一份快照」降级，这个问题在外观上完全静默：
 * 远程白名单不生效时，只有碰巧命中本地 {@code white-list} 的路径能过，其余白名单路径一律 401。</p>
 *
 * <p>归一化同时承担两件事：把默认值写成新写法，以及兼容运维环境变量里遗留的 {@code lb://}
 * （直接改写并告警，避免「配置写着注入、实际整个名单没生效」这种只有排障时才发现的静默降级）。</p>
 *
 * @author BlueWhale
 */
@Slf4j
public final class GatewayServiceUri {

    /** 历史写法：负载均衡 WebClient 解析的服务名协议 */
    private static final String LEGACY_SCHEME = "lb://";

    /** 现行写法：Framework 7 HTTP Service Client 解析的服务名协议 */
    private static final String SERVICE_SCHEME = "http://";

    /**
     * 构造器：工具类不允许实例化
     */
    private GatewayServiceUri() {
    }

    /**
     * 归一化内部调用地址。
     *
     * <p>{@code lb://<serviceId>/path} 改写为 {@code http://<serviceId>/path} 并告警一次；
     * 其余地址（含 {@code null}、空串、明确的 http/https 地址）原样返回（仅去首尾空白）。</p>
     *
     * @param uri 原始地址，可空
     * @return 归一化后的地址
     */
    public static String normalize(String uri) {
        if (uri == null) {
            return null;
        }
        String trimmed = uri.trim();
        if (trimmed.regionMatches(true, 0, LEGACY_SCHEME, 0, LEGACY_SCHEME.length())) {
            String rewritten = SERVICE_SCHEME + trimmed.substring(LEGACY_SCHEME.length());
            log.warn("内部调用地址仍使用 lb:// 写法，已改写为 http://（Spring Cloud 2025.x 不再解析 lb://，"
                    + "保留原写法会导致该名单/配置静默不生效）: {} -> {}", trimmed, rewritten);
            return rewritten;
        }
        return trimmed;
    }
}
