package com.bluewhale.gateway.config;

import com.bluewhale.gateway.common.GatewayServiceUri;
import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * 网关配置属性
 *
 * @author BlueWhale
 */
@Data
@Component
@ConfigurationProperties(prefix = "whale.gateway")
public class WhaleGatewayProperties {

    /** JWT 配置 */
    private Jwt jwt = new Jwt();

    /** CORS 配置（P1-2） */
    private Cors cors = new Cors();

    /** 不需要认证的白名单路径（支持 Ant 通配符） */
    private List<String> whiteList = new ArrayList<>();

    /**
     * 是否允许 {@code super_admin} 角色经网关下发（三员分立收尾）。
     * <p>关闭时从令牌 roles 中剥离 {@code super_admin} 再注入 {@code X-User-Roles}，
     * 避免存量令牌在下游继续命中超管全量放行分支。需与 auth 侧
     * {@code whale.auth.super-admin.enabled} 同步关闭。</p>
     */
    private boolean superAdminEnabled = true;

    /** 路由治理端点鉴权配置（P1-13） */
    private Governance governance = new Governance();

    /** WS 握手 ticket 校验配置（P2-6） */
    private WsTicket wsTicket = new WsTicket();

    /** 管理端点访问控制（P2-14） */
    private Actuator actuator = new Actuator();

    /**
     * JWT 相关配置
     *
     * @author BlueWhale
     */
    @Data
    public static class Jwt {

        /**
         * 默认占位密钥（仅限开发环境）。
         * <p>非 dev 环境若未通过环境变量 {@code WHALE_GATEWAY_JWT_SECRET} 覆盖，将被
         * {@link GatewaySecretPlaceholderChecker} 判定为不安全的配置并拒绝启动（AUTH-01）。</p>
         */
        public static final String DEFAULT_PLACEHOLDER_SECRET = "bluewhale-jwt-secret-2026-please-change-in-production";

        /** HS256 签名密钥，必须与 whale-service-auth 签发侧一致（JWKS 模式下仅用于验签过渡期旧令牌） */
        private String secret = DEFAULT_PLACEHOLDER_SECRET;

        /** 是否启用 JWKS 验签（auth 切换 RS256 后开启）；开启后按 kid 拉取公钥，无 kid 的 HS256 令牌仍走共享密钥 */
        private boolean jwksEnabled = false;

        /** JWKS 地址（服务名写 host 位：{@code http://<serviceId>/...}；{@code lb://} 会被改写） */
        private String jwksUri = "http://whale-service-auth/oauth2/jwks";

        /** JWKS 拉取超时（毫秒）：auth 抖动时快速失败，按 HS256 回落或拒绝 RS256 令牌 */
        private long jwksTimeoutMillis = 800L;

        /** JWKS 本地缓存时长（分钟）：未知 kid 会强制刷新一次，不等待 TTL */
        private long jwksCacheMinutes = 10L;

        /**
         * 设置 JWKS 地址（兼容遗留 {@code lb://} 写法）。
         *
         * @param jwksUri 原始地址
         */
        public void setJwksUri(String jwksUri) {
            this.jwksUri = GatewayServiceUri.normalize(jwksUri);
        }
    }

    /**
     * 跨域配置（P1-2）
     *
     * @author BlueWhale
     */
    @Data
    public static class Cors {

        /**
         * 允许的来源模式（{@code allowedOriginPatterns}，支持 {@code http://localhost:*} 通配形式）。
         * <p>默认值仅覆盖本机联调端口；生产环境应通过环境变量
         * {@code WHALE_GATEWAY_CORS_ALLOWED_ORIGINS} 覆盖为具体域名白名单。</p>
         */
        private List<String> allowedOrigins = new ArrayList<>(List.of("http://localhost:*", "http://127.0.0.1:*"));
    }

    /**
     * 路由治理端点鉴权配置。
     *
     * <p>{@code /actuator/routeGovernance} 不受 JWT 过滤器保护（actuator 端点不经过路由链），
     * 且包含写操作（回滚路由），必须通过 {@code X-Governance-Token} 与本文配置的令牌比对；
     * 令牌为空时一律拒绝（fail-closed），通过环境变量
     * {@code WHALE_GATEWAY_GOVERNANCE_TOKEN} 显式启用。</p>
     *
     * @author BlueWhale
     */
    @Data
    public static class Governance {

        /** 治理端点访问令牌，空表示禁用该端点（默认 fail-closed） */
        private String token = "";
    }

    /**
     * WebSocket 握手 ticket 校验配置（P2-6）。
     *
     * <p>{@code paths} 为需要一次性 ticket 的 WS 握手路径（精确匹配）。新增 WS 端点时
     * 必须同步修改本配置、远程白名单（auth 库 {@code sys_gateway_whitelist}，WS 握手无法携带
     * Authorization）与路由 predicates，否则会出现「网关放行但下游拒绝」或「网关直接 401」。</p>
     *
     * @author BlueWhale
     */
    @Data
    public static class WsTicket {

        /** 需要 ticket 的 WS 握手路径 */
        private List<String> paths = new ArrayList<>(List.of("/im/ws", "/im/world", "/doc/ws"));
    }

    /**
     * 管理端点（{@code /actuator/**}）访问控制（P2-14）。
     *
     * <p>actuator 端点不经过网关路由链，{@code JwtAuthGlobalFilter} 的白名单对其无效，
     * 因此需要独立的来源限制：默认仅允许内网/回环来源，并校验 {@code X-Forwarded-For}
     * 首段客户端地址，避免公网请求经 Nginx 转发后以「内网来源」身份访问。</p>
     *
     * @author BlueWhale
     */
    @Data
    public static class Actuator {

        /** 是否仅允许内网来源访问 {@code /actuator/**}（默认开启） */
        private boolean internalOnly = true;
    }
}
