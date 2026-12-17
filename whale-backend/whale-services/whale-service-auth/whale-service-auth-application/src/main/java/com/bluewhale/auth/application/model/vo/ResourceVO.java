package com.bluewhale.auth.application.model.vo;

import com.bluewhale.auth.domain.aggregate.ResourceAggregate;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 接口/数据资源视图对象：管理端列表与详情回显使用。
 *
 * @param id 主键
 * @param resourceKey 资源键
 * @param resourceType 资源类型
 * @param parentKey 父资源键
 * @param serviceName 所属服务
 * @param httpMethod HTTP 方法
 * @param pathPattern 路径模板
 * @param resourceName 资源名称
 * @param source 来源
 * @param accessMode 治理状态
 * @param visibility 可见级别
 * @param status 状态
 * @param lastSeenAt 最近上报时间
 * @param lastSeenVersion 最近上报版本
 * @param createTime 创建时间
 * @param updateTime 更新时间
 * @param permCodes 绑定权限码列表
 * @author BlueWhale
 */
public record ResourceVO(Long id, String resourceKey, String resourceType, String parentKey, String serviceName,
                         String httpMethod, String pathPattern, String resourceName, String source,
                         String accessMode, String visibility, Integer status, LocalDateTime lastSeenAt,
                         String lastSeenVersion, LocalDateTime createTime, LocalDateTime updateTime,
                         List<String> permCodes) {

    /**
     * 由资源聚合转换为视图对象
     *
     * @param resource 资源聚合
     * @return 资源视图对象
     */
    public static ResourceVO from(ResourceAggregate resource) {
        return new ResourceVO(resource.getId(), resource.getResourceKey(), resource.getResourceType(),
                resource.getParentKey(), resource.getServiceName(), resource.getHttpMethod(), resource.getPathPattern(),
                resource.getResourceName(), resource.getSource(), resource.getAccessMode(), resource.getVisibility(),
                resource.getStatus(), resource.getLastSeenAt(), resource.getLastSeenVersion(),
                resource.getCreateTime(), resource.getUpdateTime(), resource.getPermCodes());
    }
}
