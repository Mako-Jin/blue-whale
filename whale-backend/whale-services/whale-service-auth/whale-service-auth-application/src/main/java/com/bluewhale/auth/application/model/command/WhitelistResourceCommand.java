package com.bluewhale.auth.application.model.command;

/**
 * 资源加入白名单命令。
 *
 * @param remark 放行原因（必填）
 * @author BlueWhale
 */
public record WhitelistResourceCommand(String remark) {
}
