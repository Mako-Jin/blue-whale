package com.bluewhale.auth.interfaces.dto.response;

import java.util.List;

/**
 * 运行期判权资源快照响应。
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
public record ResourceSnapshotResponse(String resourceKey, String resourceType, String httpMethod, String pathPattern,
                                       String accessMode, String visibility, List<String> permCodes) {
}
