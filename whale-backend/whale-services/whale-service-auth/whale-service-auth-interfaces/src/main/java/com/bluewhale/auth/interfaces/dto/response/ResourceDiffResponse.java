package com.bluewhale.auth.interfaces.dto.response;

/**
 * 资源差异统计响应。
 *
 * @param total 资源总数
 * @param ungoverned 未治理资源数
 * @param neverReported 从未上报过的资源数
 * @author BlueWhale
 */
public record ResourceDiffResponse(long total, long ungoverned, long neverReported) {
}
