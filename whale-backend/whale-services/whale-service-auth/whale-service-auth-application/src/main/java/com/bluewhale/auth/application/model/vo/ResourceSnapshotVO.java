package com.bluewhale.auth.application.model.vo;

import com.bluewhale.auth.domain.aggregate.ResourceAggregate;

import java.util.List;

/**
 * 运行期判权资源快照项：某服务全部启用资源及其绑定权限码。
 *
 * @param resourceKey 资源键
 * @param resourceType 资源类型
 * @param httpMethod HTTP 方法
 * @param pathPattern 路径模板
 * @param accessMode 治理状态
 * @param visibility 可见级别
 * @param permCodes 绑定权限码列表
 * @author BlueWhale
 */
public record ResourceSnapshotVO(String resourceKey, String resourceType, String httpMethod, String pathPattern,
                                 String accessMode, String visibility, List<String> permCodes) {

    /**
     * 由资源聚合转换为快照项
     *
     * @param resource 资源聚合
     * @return 快照项
     */
    public static ResourceSnapshotVO from(ResourceAggregate resource) {
        return new ResourceSnapshotVO(resource.getResourceKey(), resource.getResourceType(), resource.getHttpMethod(),
                resource.getPathPattern(), resource.getAccessMode(), resource.getVisibility(),
                resource.getPermCodes());
    }
}
