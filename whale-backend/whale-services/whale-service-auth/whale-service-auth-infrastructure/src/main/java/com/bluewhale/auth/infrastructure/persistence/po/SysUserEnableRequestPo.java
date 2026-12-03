package com.bluewhale.auth.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 用户启用申请实体（对应 {@code sys_user_enable_request}）。
 *
 * @author BlueWhale
 */
@Data
@TableName("sys_user_enable_request")
public class SysUserEnableRequestPo implements Serializable {

    private static final long serialVersionUID = 1L;

    /** 主键 */
    private Long id;

    /** 租户 ID */
    private Long tenantId;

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

    /** 逻辑删除：0 未删除 / 1 已删除 */
    private Integer deleted;

    /** 创建时间 */
    private LocalDateTime createTime;

    /** 更新时间 */
    private LocalDateTime updateTime;
}
