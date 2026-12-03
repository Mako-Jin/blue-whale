package com.bluewhale.auth.interfaces.dto.response;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 用户启用申请响应
 *
 * @author BlueWhale
 */
@Data
public class UserEnableRequestResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 申请 ID */
    private Long id;

    /** 待启用用户 ID */
    private Long userId;

    /** 状态：PENDING / APPROVED / REJECTED */
    private String status;

    /** 申请理由 */
    private String reason;

    /** 申请人 ID */
    private Long requestedBy;

    /** 申请时间 */
    private LocalDateTime requestedAt;

    /** 审批人 ID */
    private Long decidedBy;

    /** 审批时间 */
    private LocalDateTime decidedAt;

    /** 审批意见 */
    private String decisionRemark;
}
