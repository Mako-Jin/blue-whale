package com.bluewhale.auth.application.model.vo;

/**
 * 资源上报结果视图对象。
 *
 * @param serviceName 上报服务
 * @param reported 实际处理行数
 * @param appVersion 上报应用版本
 * @author BlueWhale
 */
public record ResourceReportVO(String serviceName, int reported, String appVersion) {
}
