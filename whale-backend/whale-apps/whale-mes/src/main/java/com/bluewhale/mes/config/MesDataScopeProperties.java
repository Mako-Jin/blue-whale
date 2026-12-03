package com.bluewhale.mes.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 数据范围解析配置（配置前缀 {@code whale.mes.data-scope}）。
 *
 * <p>MES 通过 auth 内网 {@code /user/{id}/data-scope} 取用户的部门子树与默认范围。
 * 该调用发生在每个带身份的请求上，必须缓存；auth 不可达时降级为「无可见车间」并放行请求，
 * 因此缓存有效期与超时都要保守，避免故障时把整个 MES 拖成慢请求。</p>
 *
 * <p>{@code org-cache-ttl-seconds} 是「部门 → 车间/产线/工作中心/班组」展开结果的有效期。
 * 主数据变更（给车间换部门）后最迟一个周期生效，与用户权限调整的生效节奏一致。</p>
 *
 * @author BlueWhale
 */
@Getter
@Setter
@ConfigurationProperties(prefix = "whale.mes.data-scope")
public class MesDataScopeProperties {

    /** 是否启用数据范围解析；关闭后退回纯功能权限口径（仅用于应急回退） */
    private boolean enabled = true;

    /** 解析结果缓存有效期（秒） */
    private long cacheTtlSeconds = 60;

    /** 解析失败（auth 不可达）的负缓存有效期（秒），避免故障期间每个请求都打 auth */
    private long failureCacheTtlSeconds = 5;

    /** 缓存条目上限；超出后停止写入新条目而不是无界增长 */
    private int cacheMaxEntries = 5000;

    /** 组织展开结果缓存有效期（秒） */
    private long orgCacheTtlSeconds = 60;

    /** 连接超时（毫秒） */
    private int connectTimeoutMillis = 300;

    /** 读取超时（毫秒） */
    private int readTimeoutMillis = 800;
}
