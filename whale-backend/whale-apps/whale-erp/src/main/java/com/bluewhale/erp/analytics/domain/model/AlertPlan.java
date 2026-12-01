package com.bluewhale.erp.analytics.domain.model;

import com.bluewhale.erp.common.ErpErrorCode;
import lombok.Data;

import java.time.LocalDateTime;

/**
 * 预警计划建议聚合。
 *
 * <p>不变量：计划建议必须关联预警事件且内容非空；状态按 {@code DRAFT → CONFIRMED / CANCELLED}
 * 单向推进，确认与取消仅允许在草稿状态执行。</p>
 *
 * @author BlueWhale
 */
@Data
public class AlertPlan {

    /** 主键 */
    private Long id;

    /** 计划建议编号 */
    private String planNo;

    /** 来源预警事件ID */
    private Long eventId;

    /** 来源预警事件编号快照 */
    private String eventNo;

    /** 规则类型快照 */
    private String ruleType;

    /** 计划类型 */
    private String planType;

    /** 预警对象键快照 */
    private String objectKey;

    /** 计划建议内容 */
    private String content;

    /** 状态 */
    private String status;

    /** 创建人 */
    private String createdBy;

    /** 确认人 */
    private String confirmedBy;

    /** 确认时间 */
    private LocalDateTime confirmedAt;

    /** 取消人 */
    private String cancelledBy;

    /** 取消时间 */
    private LocalDateTime cancelledAt;

    /** 备注 */
    private String remark;

    /**
     * 校验计划建议建档数据。
     */
    public void validateForCreate() {
        if (eventId == null) {
            throw ErpErrorCode.exception(ErpErrorCode.ALERT_STATE_CONFLICT, "计划建议必须关联预警事件");
        }
        if (planNo == null || planNo.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.ANALYTICS_INVALID, "计划建议编号不能为空");
        }
        if (planType == null || planType.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.ANALYTICS_INVALID, "计划类型不能为空");
        }
        if (content == null || content.isBlank()) {
            throw ErpErrorCode.exception(ErpErrorCode.ANALYTICS_INVALID, "计划建议内容不能为空");
        }
        content = content.trim();
        status = AnalyticsStatus.PLAN_DRAFT;
    }

    /**
     * 确认计划建议。
     *
     * @param operator 操作人
     * @param now 操作时间
     */
    public void confirm(String operator, LocalDateTime now) {
        if (!AnalyticsStatus.PLAN_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.ALERT_STATE_CONFLICT, "仅草稿状态的计划建议可以确认");
        }
        confirmedBy = operator;
        confirmedAt = now;
        status = AnalyticsStatus.PLAN_CONFIRMED;
    }

    /**
     * 取消计划建议。
     *
     * @param operator 操作人
     * @param now 操作时间
     */
    public void cancel(String operator, LocalDateTime now) {
        if (!AnalyticsStatus.PLAN_DRAFT.equals(status)) {
            throw ErpErrorCode.exception(ErpErrorCode.ALERT_STATE_CONFLICT, "仅草稿状态的计划建议可以取消");
        }
        cancelledBy = operator;
        cancelledAt = now;
        status = AnalyticsStatus.PLAN_CANCELLED;
    }

    /**
     * 按预警规则类型映射计划类型。
     *
     * @param ruleType 规则类型
     * @return 计划类型
     */
    public static String planTypeOf(String ruleType) {
        if (ruleType == null) {
            return AnalyticsStatus.PLAN_TYPE_OTHER;
        }
        return switch (ruleType) {
            case AnalyticsStatus.RULE_STOCK_LOW -> AnalyticsStatus.PLAN_TYPE_REPLENISH;
            case AnalyticsStatus.RULE_RECEIVABLE_OVERDUE -> AnalyticsStatus.PLAN_TYPE_COLLECTION;
            case AnalyticsStatus.RULE_QUALITY_OPEN_NCR -> AnalyticsStatus.PLAN_TYPE_QUALITY_ACTION;
            case AnalyticsStatus.RULE_BUDGET_EXCEEDED -> AnalyticsStatus.PLAN_TYPE_BUDGET_CONTROL;
            default -> AnalyticsStatus.PLAN_TYPE_OTHER;
        };
    }

    /**
     * 按计划类型给出默认建议文案。
     *
     * @param planType 计划类型
     * @return 默认建议内容
     */
    public static String defaultContent(String planType) {
        if (planType == null) {
            return "建议制定处置计划并跟踪闭环";
        }
        return switch (planType) {
            case AnalyticsStatus.PLAN_TYPE_REPLENISH -> "建议补货：结合安全库存与在途数量制定补货计划";
            case AnalyticsStatus.PLAN_TYPE_COLLECTION -> "建议催收：跟进超期应收并制定催收计划";
            case AnalyticsStatus.PLAN_TYPE_QUALITY_ACTION -> "建议质量整改：针对不合格项制定纠正与预防措施";
            case AnalyticsStatus.PLAN_TYPE_BUDGET_CONTROL -> "建议预算控制：复核超预算科目并制定控制措施";
            default -> "建议制定处置计划并跟踪闭环";
        };
    }
}
