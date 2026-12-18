package com.bluewhale.auth.application.model.query;

/**
 * 数据策略分页查询（ABAC-M1）
 *
 * @param current 当前页码（从 1 开始）
 * @param size 每页条数
 * @param keyword 关键字（模糊匹配编码/名称/主体值，可空）
 * @param subjectType 主体类型过滤（可空）
 * @param effect 效果过滤（可空）
 * @param status 状态过滤（可空）
 * @author BlueWhale
 */
public record AbacPolicyPageQuery(long current, long size, String keyword, String subjectType,
                                  String effect, Integer status) {
}
