package com.bluewhale.auth.interfaces.dto.response;

import java.util.Map;

/**
 * 聚合后的 OpenAPI 文档响应。
 *
 * @param serviceName 服务名
 * @param effectiveMode 当前生效的文档模式（EXTERNAL_ONLY / ALL）
 * @param document 已按文档两态过滤的 OpenAPI 文档
 * @author BlueWhale
 */
public record OpenApiDocResponse(String serviceName, String effectiveMode, Map<String, Object> document) {
}
