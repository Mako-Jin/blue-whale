package com.bluewhale.auth.application.port;

import java.util.Map;

/**
 * 服务 OpenAPI 文档拉取端口：按服务名取目标服务 {@code /v3/api-docs} 的原始 JSON 对象。
 *
 * <p>由基础设施层实现（服务发现 + HTTP 调用 + 按需缓存），应用层只做文档两态过滤与编排。</p>
 *
 * @author BlueWhale
 */
public interface OpenApiDocFetcher {

    /**
     * 拉取指定服务的 OpenAPI 文档
     *
     * @param serviceName 服务名（与 spring.application.name 一致）
     * @return OpenAPI 文档根对象
     */
    Map<String, Object> fetch(String serviceName);
}
