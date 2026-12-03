package com.bluewhale.crm.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 数据范围解析配置（配置前缀 {@code whale.crm.data-scope}）。
 *
 * <p>CRM 通过 auth 内网 {@code /user/{id}/data-scope} 取用户的部门子树与默认范围。
 * 该调用发生在每个带身份的请求上，必须缓存；auth 不可达时降级为本人范围并放行请求，
 * 因此缓存有效期与超时都要保守，避免故障时把整个 CRM 拖成慢请求。</p>
 *
 * @author BlueWhale
 */
@Getter
@Setter
@ConfigurationProperties(prefix = "whale.crm.data-scope")
public class CrmDataScopeProperties {

    /** 是否启用数据范围解析；关闭后退回纯角色口径（仅用于应急回退） */
    private boolean enabled = true;

    /** 解析结果缓存有效期（秒） */
    private long cacheTtlSeconds = 60;

    /** 解析失败（auth 不可达）的负缓存有效期（秒），避免故障期间每个请求都打 auth */
    private long failureCacheTtlSeconds = 5;

    /** 缓存条目上限；超出后停止写入新条目而不是无界增长 */
    private int cacheMaxEntries = 5000;

    /** 连接超时（毫秒） */
    private int connectTimeoutMillis = 300;

    /** 读取超时（毫秒） */
    private int readTimeoutMillis = 800;
}
