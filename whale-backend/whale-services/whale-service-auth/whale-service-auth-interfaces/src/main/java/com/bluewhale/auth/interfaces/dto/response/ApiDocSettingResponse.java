package com.bluewhale.auth.interfaces.dto.response;

/**
 * 接口文档两态设置响应。
 *
 * @param docMode 配置的文档模式
 * @param effectiveMode 按部署环境解析后的生效模式
 * @author BlueWhale
 */
public record ApiDocSettingResponse(String docMode, String effectiveMode) {
}
