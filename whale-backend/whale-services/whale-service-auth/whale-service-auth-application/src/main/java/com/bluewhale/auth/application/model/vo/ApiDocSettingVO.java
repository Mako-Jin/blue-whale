package com.bluewhale.auth.application.model.vo;

/**
 * 接口文档两态设置视图对象。
 *
 * @param docMode 配置的文档模式（AUTO / EXTERNAL_ONLY / ALL）
 * @param effectiveMode 按部署环境解析后的生效模式（EXTERNAL_ONLY / ALL）
 * @author BlueWhale
 */
public record ApiDocSettingVO(String docMode, String effectiveMode) {
}
