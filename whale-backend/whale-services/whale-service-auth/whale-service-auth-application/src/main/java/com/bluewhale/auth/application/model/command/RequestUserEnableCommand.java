package com.bluewhale.auth.application.model.command;

/**
 * 申请启用用户命令
 *
 * @param userId 待启用用户 ID
 * @param reason 申请理由
 * @author BlueWhale
 */
public record RequestUserEnableCommand(Long userId, String reason) {
}
