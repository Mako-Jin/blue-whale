package com.bluewhale.auth.interfaces.dto.response;

import java.util.Map;

/**
 * 资源治理统计响应。
 *
 * @param total 资源总数
 * @param neverReported 从未上报过的资源数
 * @param byAccessMode 治理状态分布
 * @param byResourceType 资源类型分布
 * @author BlueWhale
 */
public record ResourceStatsResponse(long total, long neverReported, Map<String, Long> byAccessMode,
                                    Map<String, Long> byResourceType) {
}
