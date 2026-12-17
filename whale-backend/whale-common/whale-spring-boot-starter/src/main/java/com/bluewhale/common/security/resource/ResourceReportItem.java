package com.bluewhale.common.security.resource;

/**
 * 上报的资源项（字段与 auth {@code ResourceReportRequest.Item} 对齐）。
 *
 * @param resourceKey 资源键：{service}:{METHOD}:{pathPattern}
 * @param resourceType 资源类型（API / DATA_OBJECT / FIELD / MENU / BUTTON）
 * @param parentKey 父资源键（可空）
 * @param httpMethod HTTP 方法
 * @param pathPattern 路径模板
 * @param resourceName 资源名称
 * @author BlueWhale
 */
public record ResourceReportItem(String resourceKey, String resourceType, String parentKey, String httpMethod,
                                 String pathPattern, String resourceName) {
}
