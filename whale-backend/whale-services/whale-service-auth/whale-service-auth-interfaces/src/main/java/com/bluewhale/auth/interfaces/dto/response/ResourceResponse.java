package com.bluewhale.auth.interfaces.dto.response;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 接口/数据资源响应。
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
public record ResourceResponse(Long id, String resourceKey, String resourceType, String parentKey, String serviceName,
                               String httpMethod, String pathPattern, String resourceName, String source,
                               String accessMode, String visibility, Integer status, LocalDateTime lastSeenAt,
                               String lastSeenVersion, LocalDateTime createTime, LocalDateTime updateTime,
                               List<String> permCodes) {
}
