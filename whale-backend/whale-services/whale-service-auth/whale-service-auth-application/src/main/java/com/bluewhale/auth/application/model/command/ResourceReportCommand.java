package com.bluewhale.auth.application.model.command;

import java.util.List;

/**
 * 服务启动资源上报命令。
 *
 * @param serviceName 所属服务（spring.application.name）
 * @param instanceId 实例标识（可空）
 * @param appVersion 应用版本（可空）
 * @param checksum 清单校验和（可空）
 * @param resources 上报的资源项列表
 * @author BlueWhale
 */
public record ResourceReportCommand(String serviceName, String instanceId, String appVersion, String checksum,
                                    List<ReportItem> resources) {

    /**
     * 单个上报资源项。
     *
     * @param resourceKey 资源键
     * @param resourceType 资源类型
     * @param parentKey 父资源键（可空）
     * @param httpMethod HTTP 方法（仅 API）
     * @param pathPattern 路径模板（仅 API）
     * @param resourceName 资源名称
     */
    public record ReportItem(String resourceKey, String resourceType, String parentKey, String httpMethod,
                             String pathPattern, String resourceName) {
    }
}
