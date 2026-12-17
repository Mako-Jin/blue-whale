package com.bluewhale.auth.application.model.vo;

/**
 * 资源差异统计视图对象（清单/上报对账用）。
 *
 * @param total 资源总数
 * @param ungoverned 未治理资源数
 * @param neverReported 从未上报过的资源数
 * @author BlueWhale
 */
public record ResourceDiffVO(long total, long ungoverned, long neverReported) {
}
