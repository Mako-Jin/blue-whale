package com.bluewhale.auth.application.model.vo;

import java.util.Map;

/**
 * 资源治理统计视图对象。
 *
 * @param total 资源总数
 * @param neverReported 从未上报过的资源数（清单/手工数据）
 * @param byAccessMode 治理状态分布
 * @param byResourceType 资源类型分布
 * @author BlueWhale
 */
public record ResourceStatsVO(long total, long neverReported, Map<String, Long> byAccessMode,
                              Map<String, Long> byResourceType) {
}
