package com.bluewhale.auth.application.model.vo;

import java.util.Map;

/**
 * 聚合后的 OpenAPI 文档视图对象。
 *
 * @param serviceName 服务名
 * @param effectiveMode 当前生效的文档模式（EXTERNAL_ONLY / ALL）
 * @param document 已按文档两态过滤的 OpenAPI 文档（paths/components/info 等）
 * @author BlueWhale
 */
public record OpenApiDocVO(String serviceName, String effectiveMode, Map<String, Object> document) {
}
