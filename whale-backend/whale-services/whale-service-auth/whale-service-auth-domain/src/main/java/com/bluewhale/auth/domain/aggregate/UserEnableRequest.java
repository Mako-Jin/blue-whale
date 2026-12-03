package com.bluewhale.auth.domain.aggregate;

import com.bluewhale.common.core.exception.ErrorCode;
import com.bluewhale.common.domain.exception.DomainException;

import java.time.LocalDateTime;
import java.util.Objects;

/**
 * 用户启用申请聚合根（三员分立「双人复核启用」）。
 *
 * <p><b>不变量</b>：① 只有 {@code PENDING} 状态可被批准/驳回；② 批准人不得是申请人本人；
 * ③ 同一租户同一用户最多存在一条 {@code PENDING} 申请（DB 生成列唯一约束兜底）；
 * ④ 批准/驳回后状态不可回退。</p>
 *
 * <p>本类为纯领域对象，不依赖 Spring / MyBatis / Web 等框架类型。</p>
 *
 * @author BlueWhale
 */
public class UserEnableRequest {

    /** 状态：待审批 */
    public static final String STATUS_PENDING = "PENDING";
    /** 状态：已批准 */
    public static final String STATUS_APPROVED = "APPROVED";
    /** 状态：已驳回 */
    public static final String STATUS_REJECTED = "REJECTED";

    /** 备注长度上限 */
    private static final int MAX_REMARK_LENGTH = 255;

    private final Long id;
    private final Long tenantId;
    private final Long userId;
    private String status;
    private final String reason;
    private final Long requestedBy;
    private final LocalDateTime requestedAt;
    private Long decidedBy;
    private LocalDateTime decidedAt;
    private String decisionRemark;
    private final LocalDateTime createTime;
    private LocalDateTime updateTime;

    /**
     * 私有构造器：集中校验聚合不变量
     *
     * @param id             主键，新建时为 {@code null}
     * @param tenantId       租户 ID
     * @param userId         待启用用户 ID
     * @param status         状态
     * @param reason         申请理由
     * @param requestedBy    申请人 ID
     * @param requestedAt    申请时间
     * @param decidedBy      审批人 ID
     * @param decidedAt      审批时间
     * @param decisionRemark 审批意见
     * @param createTime     创建时间
     * @param updateTime     更新时间
     */
    private UserEnableRequest(Long id, Long tenantId, Long userId, String status, String reason,
                              Long requestedBy, LocalDateTime requestedAt, Long decidedBy,
                              LocalDateTime decidedAt, String decisionRemark,
                              LocalDateTime createTime, LocalDateTime updateTime) {
        if (tenantId == null || userId == null || requestedBy == null) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "启用申请缺少租户/用户/申请人");
        }
        this.id = id;
        this.tenantId = tenantId;
        this.userId = userId;
        this.status = status;
        this.reason = normalize(reason);
        this.requestedBy = requestedBy;
        this.requestedAt = requestedAt;
        this.decidedBy = decidedBy;
        this.decidedAt = decidedAt;
        this.decisionRemark = decisionRemark;
        this.createTime = createTime;
        this.updateTime = updateTime;
    }

    /**
     * 工厂方法：新建待审批申请
     *
     * @param tenantId    租户 ID
     * @param userId      待启用用户 ID
     * @param requestedBy 申请人 ID
     * @param reason      申请理由
     * @return 待审批申请
     */
    public static UserEnableRequest request(Long tenantId, Long userId, Long requestedBy, String reason) {
        LocalDateTime now = LocalDateTime.now();
        return new UserEnableRequest(null, tenantId, userId, STATUS_PENDING, reason, requestedBy, now,
                null, null, null, now, now);
    }

    /**
     * 工厂方法：从持久化数据重建聚合
     *
     * @param id             主键
     * @param tenantId       租户 ID
     * @param userId         待启用用户 ID
     * @param status         状态
     * @param reason         申请理由
     * @param requestedBy    申请人 ID
     * @param requestedAt    申请时间
     * @param decidedBy      审批人 ID
     * @param decidedAt      审批时间
     * @param decisionRemark 审批意见
     * @param createTime     创建时间
     * @param updateTime     更新时间
     * @return 重建的聚合
     */
    public static UserEnableRequest restore(Long id, Long tenantId, Long userId, String status, String reason,
                                            Long requestedBy, LocalDateTime requestedAt, Long decidedBy,
                                            LocalDateTime decidedAt, String decisionRemark,
                                            LocalDateTime createTime, LocalDateTime updateTime) {
        return new UserEnableRequest(id, tenantId, userId, status, reason, requestedBy, requestedAt,
                decidedBy, decidedAt, decisionRemark, createTime, updateTime);
    }

    /**
     * 批准启用申请
     *
     * @param deciderId 审批人 ID
     * @param remark    审批意见
     */
    public void approve(Long deciderId, String remark) {
        requirePending();
        if (Objects.equals(deciderId, requestedBy)) {
            throw new DomainException(ErrorCode.FORBIDDEN, "启用申请不能由申请人本人批准");
        }
        this.status = STATUS_APPROVED;
        this.decidedBy = deciderId;
        this.decidedAt = LocalDateTime.now();
        this.decisionRemark = normalize(remark);
        this.updateTime = this.decidedAt;
    }

    /**
     * 驳回启用申请
     *
     * @param deciderId 审批人 ID
     * @param remark    审批意见
     */
    public void reject(Long deciderId, String remark) {
        requirePending();
        if (Objects.equals(deciderId, requestedBy)) {
            throw new DomainException(ErrorCode.FORBIDDEN, "启用申请不能由申请人本人驳回");
        }
        this.status = STATUS_REJECTED;
        this.decidedBy = deciderId;
        this.decidedAt = LocalDateTime.now();
        this.decisionRemark = normalize(remark);
        this.updateTime = this.decidedAt;
    }

    /**
     * 校验当前处于待审批状态
     */
    private void requirePending() {
        if (!STATUS_PENDING.equals(status)) {
            throw new DomainException(ErrorCode.PARAM_ERROR, "启用申请已处理，不能重复审批");
        }
    }

    /**
     * 归一化备注：去空白并按上限截断
     *
     * @param value 原始备注
     * @return 归一化结果
     */
    private String normalize(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() > MAX_REMARK_LENGTH ? trimmed.substring(0, MAX_REMARK_LENGTH) : trimmed;
    }

    /**
     * 获取主键
     *
     * @return 主键
     */
    public Long getId() {
        return id;
    }

    /**
     * 获取租户 ID
     *
     * @return 租户 ID
     */
    public Long getTenantId() {
        return tenantId;
    }

    /**
     * 获取待启用用户 ID
     *
     * @return 用户 ID
     */
    public Long getUserId() {
        return userId;
    }

    /**
     * 获取状态
     *
     * @return 状态
     */
    public String getStatus() {
        return status;
    }

    /**
     * 获取申请理由
     *
     * @return 申请理由
     */
    public String getReason() {
        return reason;
    }

    /**
     * 获取申请人 ID
     *
     * @return 申请人 ID
     */
    public Long getRequestedBy() {
        return requestedBy;
    }

    /**
     * 获取申请时间
     *
     * @return 申请时间
     */
    public LocalDateTime getRequestedAt() {
        return requestedAt;
    }

    /**
     * 获取审批人 ID
     *
     * @return 审批人 ID
     */
    public Long getDecidedBy() {
        return decidedBy;
    }

    /**
     * 获取审批时间
     *
     * @return 审批时间
     */
    public LocalDateTime getDecidedAt() {
        return decidedAt;
    }

    /**
     * 获取审批意见
     *
     * @return 审批意见
     */
    public String getDecisionRemark() {
        return decisionRemark;
    }

    /**
     * 获取创建时间
     *
     * @return 创建时间
     */
    public LocalDateTime getCreateTime() {
        return createTime;
    }

    /**
     * 获取更新时间
     *
     * @return 更新时间
     */
    public LocalDateTime getUpdateTime() {
        return updateTime;
    }
}
