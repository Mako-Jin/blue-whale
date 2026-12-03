package com.bluewhale.auth.application.model.command;

/**
 * 审批启用申请命令
 *
 * @param requestId 申请 ID
 * @param remark    审批意见
 * @author BlueWhale
 */
public record DecideUserEnableCommand(Long requestId, String remark) {
}
