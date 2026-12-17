package com.bluewhale.auth.application.model.command;

/**
 * 更新接口文档设置命令。
 *
 * @param docMode 文档模式（AUTO / EXTERNAL_ONLY / ALL）
 * @author BlueWhale
 */
public record UpdateApiDocSettingCommand(String docMode) {
}
