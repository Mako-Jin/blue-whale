package com.bluewhale.auth.application.model.command;

/**
 * 变更资源对外可见级别命令。
 *
 * @param visibility 可见级别（INTERNAL 仅内部联调 / EXTERNAL 对外可调用）
 * @author BlueWhale
 */
public record ChangeResourceVisibilityCommand(String visibility) {
}
