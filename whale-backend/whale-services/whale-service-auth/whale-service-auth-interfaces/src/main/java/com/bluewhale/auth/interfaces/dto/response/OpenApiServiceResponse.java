package com.bluewhale.auth.interfaces.dto.response;

/**
 * OpenAPI 聚合服务条目响应。
 *
 * @param serviceName 服务名
 * @param apiCount 已登记的启用 API 资源数量
 * @author BlueWhale
 */
public record OpenApiServiceResponse(String serviceName, long apiCount) {
}
