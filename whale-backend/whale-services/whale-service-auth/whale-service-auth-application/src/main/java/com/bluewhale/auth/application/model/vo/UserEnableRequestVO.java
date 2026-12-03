package com.bluewhale.auth.application.model.vo;

import java.time.LocalDateTime;

/**
 * 用户启用申请视图
 *
 * @param id             申请 ID
 * @param userId         待启用用户 ID
 * @param status         状态
 * @param reason         申请理由
 * @param requestedBy    申请人 ID
 * @param requestedAt    申请时间
 * @param decidedBy      审批人 ID
 * @param decidedAt      审批时间
 * @param decisionRemark 审批意见
 * @author BlueWhale
 */
public record UserEnableRequestVO(
        Long id, Long userId, String status, String reason,
        Long requestedBy, LocalDateTime requestedAt,
        Long decidedBy, LocalDateTime decidedAt, String decisionRemark) {
}
