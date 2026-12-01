package com.bluewhale.erp.qc.application.command;

import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * 不合格品关闭审批命令（通过/驳回）。
 *
 * @author BlueWhale
 */
@Data
public class NcrCloseApprovalCommand {

    /** 关闭审批人 */
    @Size(max = 64)
    private String approver;

    /** 审批意见 */
    @Size(max = 255)
    private String remark;
}
