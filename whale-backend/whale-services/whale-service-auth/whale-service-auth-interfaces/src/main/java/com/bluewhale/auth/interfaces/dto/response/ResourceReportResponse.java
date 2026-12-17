package com.bluewhale.auth.interfaces.dto.response;

/**
 * 资源上报结果响应。
 *
 * @param serviceName 上报服务
 * @param reported 实际处理行数
 * @param appVersion 上报应用版本
 * @author BlueWhale
 */
public record ResourceReportResponse(String serviceName, int reported, String appVersion) {
}
