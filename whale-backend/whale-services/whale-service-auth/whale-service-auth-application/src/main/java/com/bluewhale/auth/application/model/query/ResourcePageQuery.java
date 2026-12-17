package com.bluewhale.auth.application.model.query;

/**
 * 接口/数据资源分页查询条件。
 *
 * @param current 当前页码
 * @param size 每页条数
 * @param serviceName 服务名精确过滤（可空）
 * @param resourceType 资源类型精确过滤（可空）
 * @param accessMode 治理状态精确过滤（可空）
 * @param visibility 可见级别精确过滤（可空）
 * @param keyword 资源键/名称/路径模糊匹配关键字（可空）
 * @param docView 是否接口文档视图：为 true 时按文档模式（正式环境仅对外接口 / 内部联调全量）过滤
 * @author BlueWhale
 */
public record ResourcePageQuery(long current, long size, String serviceName, String resourceType, String accessMode,
                                String visibility, String keyword, boolean docView) {
}
