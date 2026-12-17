package com.bluewhale.auth.application.model.command;

/**
 * 变更资源治理状态命令。
 *
 * @param accessMode 目标治理状态（PERMISSION / WHITELIST / INTERNAL / UNGOVERNED）
 * @author BlueWhale
 */
public record ChangeResourceAccessModeCommand(String accessMode) {
}
