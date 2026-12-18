package com.bluewhale.auth.application.model.vo;

/**
 * OpenAPI 聚合服务条目视图对象。
 *
 * @param serviceName 服务名
 * @param apiCount 已登记的启用 API 资源数量
 * @author BlueWhale
 */
public record OpenApiServiceVO(String serviceName, long apiCount) {
}
